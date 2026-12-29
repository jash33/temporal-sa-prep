// The tables behind the fake services. Every build uses them.
import { RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { AttributeType, Billing, TableV2 } from 'aws-cdk-lib/aws-dynamodb';
import type { IGrantable } from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';
import { TABLES } from 'shared/config';

export class SharedStack extends Stack {
  private readonly tables: TableV2[];

  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props);

    this.tables = [
      createTable(this, 'Payments', TABLES.payments, 'paymentId'),
      createTable(this, 'Stock', TABLES.stock, 'item'),
      createTable(this, 'Emails', TABLES.emails, 'emailId'),
      createTable(this, 'Switches', TABLES.switches, 'service'),
    ];
  }

  /** Lets a build call the fake services. */
  grantServices(grantee: IGrantable): void {
    for (const table of this.tables) table.grantReadWriteData(grantee);
  }
}

/** A pay-per-request table that is deleted along with its stack. */
export function createTable(scope: Construct, id: string, tableName: string, key: string): TableV2 {
  return new TableV2(scope, id, {
    tableName,
    partitionKey: { name: key, type: AttributeType.STRING },
    billing: Billing.onDemand(),
    removalPolicy: RemovalPolicy.DESTROY,
  });
}
