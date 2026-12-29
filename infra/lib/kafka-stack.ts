// Stage 2: only the status table. Kafka and the services run on the laptop.
import { Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import { ORDERS_TABLE } from 'kafka-events/names';
import { createTable, type SharedStack } from './shared-stack.ts';

interface KafkaStackProps extends StackProps {
  shared: SharedStack;
}

export class KafkaStack extends Stack {
  constructor(scope: Construct, id: string, { shared, ...props }: KafkaStackProps) {
    super(scope, id, props);
    this.addDependency(shared);

    createTable(this, 'Orders', ORDERS_TABLE, 'orderId');
  }
}
