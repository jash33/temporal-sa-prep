// Events say what has happened. Nobody is told what to do next.
import { publish } from 'shared/kafka';
import { EVENTS_TOPIC } from './names.ts';

export type EventType = 'order approved' | 'card charged' | 'stock reserved' | 'stock ran out';

export interface OrderEvent {
  type: EventType;
  orderId: string;
}

export function publishEvent(type: EventType, orderId: string): Promise<void> {
  const event: OrderEvent = { type, orderId };
  return publish(EVENTS_TOPIC, orderId, event);
}
