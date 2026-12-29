// Hand-built state. No engine tracks where an order is, so this table has to.
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { db } from 'shared/dynamo';
import type { OrderSummary } from 'shared/order-process';
import { ORDERS_TABLE } from './names.ts';

export type Status =
  | 'waiting for review'
  | 'approved'
  | 'charged'
  | 'reserved'
  | 'completed'
  | 'rejected'
  | 'timed out'
  | 'out of stock'
  | 'refunded';

export async function createOrder(orderId: string): Promise<void> {
  const status: Status = 'waiting for review';
  const order: OrderSummary = { orderId, status, placedAt: new Date().toISOString() };
  await db.put({ TableName: ORDERS_TABLE, Item: order });
}

export async function hasStatus(orderId: string, status: Status): Promise<boolean> {
  const { Item } = await db.get({
    TableName: ORDERS_TABLE,
    Key: { orderId },
    ConsistentRead: true,
  });
  return Item?.status === status;
}

/**
 * Moves an order from one status to the next.
 * Returns false if something else moved it first, so two callers can't both win.
 */
export async function moveOrder(orderId: string, from: Status, to: Status): Promise<boolean> {
  try {
    await db.update({
      TableName: ORDERS_TABLE,
      Key: { orderId },
      UpdateExpression: 'SET #status = :to',
      ConditionExpression: '#status = :from',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':from': from, ':to': to },
    });
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return false;
    throw error;
  }
}

export async function listOrders(): Promise<OrderSummary[]> {
  const { Items } = await db.scan({ TableName: ORDERS_TABLE });
  return (Items ?? []) as OrderSummary[];
}
