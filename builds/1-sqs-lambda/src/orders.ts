// What the shop does: place an order and review it. The web server calls this.
import { REVIEW_TIMEOUT_SECONDS } from 'shared/config';
import { newOrderId } from 'shared/order-id';
import type { Decision, OrderProcess } from 'shared/order-process';
import { sendStep } from './queue.ts';
import { createOrder, listOrders, moveOrder } from './status-table.ts';

async function placeOrder(): Promise<string> {
  const orderId = newOrderId();

  await createOrder(orderId);
  // A crash here leaves an order that never times out.
  await sendStep('timeOutReview', orderId, REVIEW_TIMEOUT_SECONDS);
  return orderId;
}

async function reviewOrder(orderId: string, decision: Decision): Promise<boolean> {
  if (decision === 'reject') return moveOrder(orderId, 'waiting for review', 'rejected');

  const approved = await moveOrder(orderId, 'waiting for review', 'approved');
  // A crash here leaves an approved order that nothing will ever charge.
  if (approved) await sendStep('chargeCard', orderId);
  return approved;
}

const repeatApproval = (orderId: string) => sendStep('chargeCard', orderId);

export const sqsLambda: OrderProcess = { placeOrder, reviewOrder, listOrders, repeatApproval };
