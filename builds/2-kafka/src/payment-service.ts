import { ORDER_PRICE } from 'shared/config';
import { charge, refund } from 'shared/payment';
import type { EventHandlers } from './consumer.ts';
import { publishEvent } from './events.ts';
import { hasStatus, moveOrder } from './status-table.ts';

async function chargeCard(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'approved')) {
    await charge(orderId, ORDER_PRICE);
    // A crash here means the card is charged again when Kafka redelivers the event.
    await moveOrder(orderId, 'approved', 'charged');
  }
  if (await hasStatus(orderId, 'charged')) await publishEvent('card charged', orderId);
}

async function refundCard(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'out of stock')) {
    await refund(orderId, ORDER_PRICE);
    await moveOrder(orderId, 'out of stock', 'refunded');
  }
}

export const paymentService: EventHandlers = {
  'order approved': chargeCard,
  'stock ran out': refundCard,
};
