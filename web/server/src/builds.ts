// The builds the page can run.
import { kafkaEvents } from 'kafka-events/orders';
import type { OrderProcess } from 'shared/order-process';
import { sqsLambda } from 'sqs-lambda/orders';
import { stepFunctions } from 'step-functions/orders';
import { temporalOrders } from 'temporal-orders/orders';

interface Build {
  id: string;
  title: string;
  process: OrderProcess;
}

export const builds: Build[] = [
  { id: 'sqs-lambda', title: 'Stage 1: SQS and Lambda', process: sqsLambda },
  { id: 'kafka', title: 'Stage 2: Kafka', process: kafkaEvents },
  { id: 'step-functions', title: 'Stage 3: Step Functions', process: stepFunctions },
  { id: 'temporal', title: 'Stage 4: Temporal', process: temporalOrders },
];

export function findProcess(id: string): OrderProcess {
  const build = builds.find((build) => build.id === id);
  if (!build) throw new Error(`There is no build called ${id}`);
  return build.process;
}
