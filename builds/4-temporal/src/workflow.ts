// The whole order process, in one function. Temporal records each step, so if
// the worker dies, another one carries on from the same place.
import {
  condition,
  defineSignal,
  proxyActivities,
  setHandler,
  upsertMemo,
} from '@temporalio/workflow';
import { ORDER_PRICE, REVIEW_TIMEOUT_SECONDS } from 'shared/config';
import type { Decision } from 'shared/order-process';
import type * as activities from './activities.ts';
import type { publishCompleted } from './kafka-activities.ts';
import { KAFKA_TASK_QUEUE } from './names.ts';

// A failed Activity is tried again until it works, unless you set a limit.
const { charge, refund, reserve, sendConfirmation } = proxyActivities<typeof activities>({
  startToCloseTimeout: '20 seconds',
  retry: { maximumInterval: '10 seconds' },
});

const kafka = proxyActivities<{ publishCompleted: typeof publishCompleted }>({
  taskQueue: KAFKA_TASK_QUEUE,
  startToCloseTimeout: '20 seconds',
});

export const reviewSignal = defineSignal<[Decision]>('review');

export async function orderProcess(orderId: string): Promise<void> {
  let decision: Decision | undefined;
  setHandler(reviewSignal, (value) => {
    decision ??= value; // Only the first review counts.
  });

  setStatus('waiting for review');
  await condition(() => decision !== undefined, REVIEW_TIMEOUT_SECONDS * 1_000);
  if (!decision) return setStatus('timed out');
  if (decision === 'reject') return setStatus('rejected');

  setStatus('approved');
  await charge(orderId, ORDER_PRICE);
  setStatus('charged');

  const reserved = await reserve();
  if (!reserved) {
    setStatus('out of stock');
    await refund(orderId, ORDER_PRICE);
    return setStatus('refunded');
  }
  setStatus('reserved');

  await sendConfirmation(orderId);
  await kafka.publishCompleted(orderId);
  setStatus('completed');
}

/** Only for the page. Temporal doesn't need it to know where the order is. */
function setStatus(status: string): void {
  upsertMemo({ status });
}
