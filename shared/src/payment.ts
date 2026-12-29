// Fake payment service. Every call adds a record, so a double charge shows up.
import { randomUUID } from 'node:crypto';
import { TABLES } from './config.ts';
import { db } from './dynamo.ts';
import { runService } from './switches.ts';

export interface Payment {
  paymentId: string;
  orderId: string;
  type: 'charge' | 'refund';
  amount: number;
}

export const charge = (orderId: string, amount: number) => record('charge', orderId, amount);
export const refund = (orderId: string, amount: number) => record('refund', orderId, amount);

function record(type: Payment['type'], orderId: string, amount: number): Promise<void> {
  return runService('payment', async () => {
    const payment: Payment = { paymentId: randomUUID(), orderId, type, amount };
    await db.put({ TableName: TABLES.payments, Item: payment });
  });
}

export async function listPayments(): Promise<Payment[]> {
  const { Items } = await db.scan({ TableName: TABLES.payments });
  return (Items ?? []) as Payment[];
}
