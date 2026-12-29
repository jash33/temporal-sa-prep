// Stage 1: one queue of steps, one Lambda that runs them, and a status table.
import { Duration, Stack, type StackProps } from 'aws-cdk-lib';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import { Queue } from 'aws-cdk-lib/aws-sqs';
import type { Construct } from 'constructs';
import { ORDERS_TABLE, STEPS_QUEUE } from 'sqs-lambda/names';
import { createTable, type SharedStack } from './shared-stack.ts';
import { createWorker } from './worker-function.ts';

interface SqsLambdaStackProps extends StackProps {
  shared: SharedStack;
}

export class SqsLambdaStack extends Stack {
  constructor(scope: Construct, id: string, { shared, ...props }: SqsLambdaStackProps) {
    super(scope, id, props);

    const orders = createTable(this, 'Orders', ORDERS_TABLE, 'orderId');

    // Messages that failed three times end up here, and wait for a person.
    const deadLetters = new Queue(this, 'DeadLetters', {
      queueName: `${STEPS_QUEUE}-dead-letters`,
      retentionPeriod: Duration.days(14),
    });

    const steps = new Queue(this, 'Steps', {
      queueName: STEPS_QUEUE,
      // How long SQS waits for a step to finish before it delivers the message again.
      visibilityTimeout: Duration.seconds(30),
      deadLetterQueue: { queue: deadLetters, maxReceiveCount: 3 },
    });

    const worker = createWorker(this, 'sa-prep-sqs-lambda-worker', '1-sqs-lambda/src/worker.ts');
    worker.addEventSource(new SqsEventSource(steps, { batchSize: 1 }));

    orders.grantReadWriteData(worker);
    steps.grantSendMessages(worker);
    shared.grantServices(worker);
  }
}
