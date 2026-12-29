// The Lambda function. SQS calls it with a message, and it runs that step.
// If the step throws, SQS delivers the message again. After three tries, the
// message moves to the dead-letter queue and the order stops where it is.
import type { SQSEvent } from 'aws-lambda';
import type { StepMessage } from './queue.ts';
import { steps } from './steps.ts';

export async function handler(event: SQSEvent): Promise<void> {
  for (const record of event.Records) {
    const { step, orderId } = JSON.parse(record.body) as StepMessage;
    console.log(`${orderId}: ${step}, try ${record.attributes.ApproximateReceiveCount}`);
    await steps[step](orderId);
  }
}
