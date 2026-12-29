// The builds the page can run. Each stage adds one line here.
import type { OrderProcess } from 'shared/order-process';
import { sqsLambda } from 'sqs-lambda/orders';

interface Build {
  id: string;
  title: string;
  process: OrderProcess;
}

export const builds: Build[] = [
  { id: 'sqs-lambda', title: 'Stage 1: SQS and Lambda', process: sqsLambda },
];

export function findProcess(id: string): OrderProcess {
  const build = builds.find((build) => build.id === id);
  if (!build) throw new Error(`There is no build called ${id}`);
  return build.process;
}
