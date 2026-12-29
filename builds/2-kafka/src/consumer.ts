// Connects a service to Kafka. Kafka has no per-message retries and no
// dead-letter queue, so both are written here by hand.
import { setTimeout as sleep } from 'node:timers/promises';
import { kafka, publish } from 'shared/kafka';
import type { EventType, OrderEvent } from './events.ts';
import { DEAD_LETTERS_TOPIC, EVENTS_TOPIC } from './names.ts';

const MAX_TRIES = 3;
const RETRY_DELAY_MS = 5_000;

/** What a service does for each event it cares about. It ignores the rest. */
export type EventHandlers = Partial<Record<EventType, (orderId: string) => Promise<void>>>;

/** Each service has its own group ID, so every service sees every event. */
export async function startConsumer(groupId: string, handlers: EventHandlers): Promise<void> {
  const consumer = kafka.consumer({ groupId });
  await consumer.connect();
  await consumer.subscribe({ topic: EVENTS_TOPIC, fromBeginning: true });

  await consumer.run({
    eachMessage: async ({ message, heartbeat }) => {
      const event = JSON.parse(message.value!.toString()) as OrderEvent;
      const handler = handlers[event.type];
      if (handler) await handleWithRetries(groupId, event, handler, heartbeat);
    },
  });
}

/** While this waits to retry, every other order in the same partition waits too. */
async function handleWithRetries(
  groupId: string,
  event: OrderEvent,
  handler: (orderId: string) => Promise<void>,
  heartbeat: () => Promise<void>,
): Promise<void> {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    console.log(`${event.orderId}: ${groupId} got "${event.type}", try ${attempt}`);
    try {
      return await handler(event.orderId);
    } catch (error) {
      console.error(`${event.orderId}: ${groupId} failed.`, (error as Error).message);
    }
    await sleep(RETRY_DELAY_MS);
    await heartbeat(); // Tells Kafka that this consumer is still alive.
  }

  console.error(`${event.orderId}: ${groupId} gave up, moved to dead letters`);
  await publish(DEAD_LETTERS_TOPIC, event.orderId, event);
}
