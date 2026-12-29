// Puts dead letters back on the main topic. SQS has a button for this.
import { kafka, publish } from 'shared/kafka';
import type { OrderEvent } from './events.ts';
import { DEAD_LETTERS_TOPIC, EVENTS_TOPIC } from './names.ts';

const consumer = kafka.consumer({ groupId: 'redrive' });
await consumer.connect();
await consumer.subscribe({ topic: DEAD_LETTERS_TOPIC, fromBeginning: true });

await consumer.run({
  eachMessage: async ({ message }) => {
    const event = JSON.parse(message.value!.toString()) as OrderEvent;
    await publish(EVENTS_TOPIC, event.orderId, event);
    console.log(`${event.orderId}: sent "${event.type}" again`);
  },
});

console.log('Looking for dead letters. Press Ctrl+C when the stuck orders have moved.');
