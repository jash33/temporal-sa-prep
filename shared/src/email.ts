// Fake email service. Emails go into a table that acts as a pretend inbox.
import { randomUUID } from 'node:crypto';
import { TABLES } from './config.ts';
import { db } from './dynamo.ts';
import { runService } from './switches.ts';

export interface Email {
  emailId: string;
  orderId: string;
  subject: string;
}

export function sendConfirmation(orderId: string): Promise<void> {
  return runService('email', async () => {
    const email: Email = { emailId: randomUUID(), orderId, subject: 'Your hoodie is on its way' };
    await db.put({ TableName: TABLES.emails, Item: email });
  });
}

export async function listEmails(): Promise<Email[]> {
  const { Items } = await db.scan({ TableName: TABLES.emails });
  return (Items ?? []) as Email[];
}
