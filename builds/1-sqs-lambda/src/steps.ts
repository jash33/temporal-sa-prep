// The order process, one function per step. Each step ends by queueing the next.
//
//   chargeCard -> reserveStock -> sendEmail
//                              -> refundCard (if out of stock)
//
// SQS can deliver a message twice, so each step first checks the order's status.
// If the work is already done, it only queues the next step again. That covers a
// crash between saving the status and queueing the next step.
import { ORDER_PRICE } from 'shared/config';
import { sendConfirmation } from 'shared/email';
import { reserve } from 'shared/inventory';
import { charge, refund } from 'shared/payment';
import { sendStep, type StepName } from './queue.ts';
import { hasStatus, moveOrder } from './status-table.ts';

async function timeOutReview(orderId: string): Promise<void> {
  // Does nothing if the order was approved or rejected in time.
  await moveOrder(orderId, 'waiting for review', 'timed out');
}

async function chargeCard(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'approved')) {
    await charge(orderId, ORDER_PRICE);
    // A crash here means the retry charges the card again.
    await moveOrder(orderId, 'approved', 'charged');
  }
  if (await hasStatus(orderId, 'charged')) await sendStep('reserveStock', orderId);
}

async function reserveStock(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'charged')) {
    const reserved = await reserve();
    await moveOrder(orderId, 'charged', reserved ? 'reserved' : 'out of stock');
  }
  if (await hasStatus(orderId, 'reserved')) await sendStep('sendEmail', orderId);
  if (await hasStatus(orderId, 'out of stock')) await sendStep('refundCard', orderId);
}

async function sendEmail(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'reserved')) {
    await sendConfirmation(orderId);
    await moveOrder(orderId, 'reserved', 'completed');
  }
}

async function refundCard(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'out of stock')) {
    await refund(orderId, ORDER_PRICE);
    await moveOrder(orderId, 'out of stock', 'refunded');
  }
}

export const steps: Record<StepName, (orderId: string) => Promise<void>> = {
  timeOutReview,
  chargeCard,
  reserveStock,
  sendEmail,
  refundCard,
};
