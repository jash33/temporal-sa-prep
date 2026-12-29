// Hand-built state for the two manual builds. No engine tracks where an order
// is, so a table has to.
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { db } from './dynamo.ts';
import type { OrderSummary } from './order-process.ts';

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

export function statusTable(TableName: string) {
  async function createOrder(orderId: string): Promise<void> {
    const status: Status = 'waiting for review';
    const order: OrderSummary = { orderId, status, placedAt: new Date().toISOString() };
    await db.put({ TableName, Item: order });
  }

  async function hasStatus(orderId: string, status: Status): Promise<boolean> {
    const { Item } = await db.get({ TableName, Key: { orderId }, ConsistentRead: true });
    return Item?.status === status;
  }

  /**
   * Moves an order from one status to the next.
   * Returns false if something else moved it first, so two callers can't both win.
   */
  async function moveOrder(orderId: string, from: Status, to: Status): Promise<boolean> {
    try {
      await db.update({
        TableName,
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

  async function listOrders(): Promise<OrderSummary[]> {
    const { Items } = await db.scan({ TableName });
    return (Items ?? []) as OrderSummary[];
  }

  return { createOrder, hasStatus, moveOrder, listOrders };
}
