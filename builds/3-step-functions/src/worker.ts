// The Lambda function. The state machine calls it once for each task.
// It knows nothing about the order of the steps, only how to do each one.
import { ORDER_PRICE } from 'shared/config';
import { db } from 'shared/dynamo';
import { sendConfirmation } from 'shared/email';
import { reserve } from 'shared/inventory';
import { charge } from 'shared/payment';
import { TOKENS_TABLE } from './names.ts';

interface TaskInput {
  task: keyof typeof tasks;
  orderId: string;
  /** Only sent with requestReview. Whoever holds it can resume the state machine. */
  token?: string;
}

const tasks = {
  requestReview: ({ orderId, token }: TaskInput) =>
    db.put({ TableName: TOKENS_TABLE, Item: { orderId, token } }),
  chargeCard: ({ orderId }: TaskInput) => charge(orderId, ORDER_PRICE),
  reserveStock: () => reserve(),
  sendEmail: ({ orderId }: TaskInput) => sendConfirmation(orderId),
};

export async function handler(input: TaskInput): Promise<unknown> {
  console.log(`${input.orderId}: ${input.task}`);
  return tasks[input.task](input);
}
