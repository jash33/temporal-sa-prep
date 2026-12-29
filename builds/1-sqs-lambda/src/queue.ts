// Sends a message that says which step an order needs next.
import { SQS } from '@aws-sdk/client-sqs';
import { STEPS_QUEUE } from './names.ts';

export type StepName = 'timeOutReview' | 'chargeCard' | 'reserveStock' | 'sendEmail' | 'refundCard';

export interface StepMessage {
  step: StepName;
  orderId: string;
}

const sqs = new SQS();
let queueUrl: string | undefined;

/** SQS can hold a message back for 15 minutes at most. */
export async function sendStep(step: StepName, orderId: string, delaySeconds = 0): Promise<void> {
  queueUrl ??= (await sqs.getQueueUrl({ QueueName: STEPS_QUEUE })).QueueUrl;

  const message: StepMessage = { step, orderId };
  await sqs.sendMessage({
    QueueUrl: queueUrl,
    MessageBody: JSON.stringify(message),
    DelaySeconds: delaySeconds,
  });
}
