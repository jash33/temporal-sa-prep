// The scheduled job. It checks every order, every minute, to find the few that
// have waited too long for a review.
import { REVIEW_TIMEOUT_SECONDS } from 'shared/config';
import { listOrders, moveOrder } from './status-table.ts';

const EVERY_MINUTE = 60_000;

export function startTimeoutJob(): void {
  setInterval(() => cancelOldOrders().catch(console.error), EVERY_MINUTE);
}

async function cancelOldOrders(): Promise<void> {
  const deadline = Date.now() - REVIEW_TIMEOUT_SECONDS * 1_000;

  for (const { orderId, status, placedAt } of await listOrders()) {
    if (status !== 'waiting for review' || Date.parse(placedAt) > deadline) continue;

    // Returns false if the order was approved since we read the list.
    const cancelled = await moveOrder(orderId, 'waiting for review', 'timed out');
    if (cancelled) console.log(`${orderId}: nobody reviewed it, cancelled`);
  }
}
