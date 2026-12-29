import { publish } from 'shared/kafka';
import { COMPLETED_TOPIC } from './names.ts';

export async function publishCompleted(orderId: string): Promise<void> {
  await publish(COMPLETED_TOPIC, orderId, { orderId });
}
