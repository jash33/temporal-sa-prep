import { sendConfirmation } from 'shared/email';
import type { EventHandlers } from './consumer.ts';
import { hasStatus, moveOrder } from './status-table.ts';

async function sendEmail(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'reserved')) {
    await sendConfirmation(orderId);
    await moveOrder(orderId, 'reserved', 'completed');
  }
}

export const emailService: EventHandlers = {
  'stock reserved': sendEmail,
};
