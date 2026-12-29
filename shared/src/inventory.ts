// Fake inventory service. It sells one item: a hoodie.
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { TABLES } from './config.ts';
import { db } from './dynamo.ts';
import { runService } from './switches.ts';

const Key = { item: 'hoodie' };

/** Takes one hoodie off the shelf. Returns false if there are none left. */
export function reserve(): Promise<boolean> {
  return runService('inventory', async () => {
    try {
      await db.update({
        TableName: TABLES.stock,
        Key,
        UpdateExpression: 'SET units = units - :one',
        ConditionExpression: 'units >= :one',
        ExpressionAttributeValues: { ':one': 1 },
      });
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  });
}

export async function getStock(): Promise<number> {
  const { Item } = await db.get({ TableName: TABLES.stock, Key });
  return Item?.units ?? 0;
}

export async function setStock(units: number): Promise<void> {
  await db.put({ TableName: TABLES.stock, Item: { ...Key, units } });
}
