// Runs all three services and the scheduled job. In production, each would be
// deployed on its own.
import { createTopics } from 'shared/kafka';
import { startConsumer } from './consumer.ts';
import { emailService } from './email-service.ts';
import { inventoryService } from './inventory-service.ts';
import { DEAD_LETTERS_TOPIC, EVENTS_TOPIC } from './names.ts';
import { paymentService } from './payment-service.ts';
import { startTimeoutJob } from './timeout-job.ts';

await createTopics(EVENTS_TOPIC, DEAD_LETTERS_TOPIC);
await Promise.all([
  startConsumer('payment-service', paymentService),
  startConsumer('inventory-service', inventoryService),
  startConsumer('email-service', emailService),
]);
startTimeoutJob();

console.log('Services ready');
