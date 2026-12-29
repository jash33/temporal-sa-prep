// What the shop does: place an order and review it. The web server calls this.
import { newOrderId } from 'shared/order-id';
import type { Decision, OrderProcess } from 'shared/order-process';
import { publishEvent } from './events.ts';
import { createOrder, listOrders, moveOrder } from './status-table.ts';

async function placeOrder(): Promise<string> {
  const orderId = newOrderId();
  // Kafka can't delay a message, so nothing is sent here. See timeout-job.ts.
  await createOrder(orderId);
  return orderId;
}

async function reviewOrder(orderId: string, decision: Decision): Promise<boolean> {
  if (decision === 'reject') return moveOrder(orderId, 'waiting for review', 'rejected');

  const approved = await moveOrder(orderId, 'waiting for review', 'approved');
  // A crash here leaves an approved order that nothing will ever charge.
  if (approved) await publishEvent('order approved', orderId);
  return approved;
}

const repeatApproval = (orderId: string) => publishEvent('order approved', orderId);

export const kafkaEvents: OrderProcess = { placeOrder, reviewOrder, listOrders, repeatApproval };
