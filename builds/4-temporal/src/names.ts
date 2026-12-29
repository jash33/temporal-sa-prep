export const REQUESTS_TOPIC = 'sa-prep-order-requests';
export const COMPLETED_TOPIC = 'sa-prep-orders-completed';

/** Polled by worker.ts, on the laptop or on AWS. */
export const ORDERS_TASK_QUEUE = 'orders';

/** Polled only by kafka-bridge.ts, because only the laptop can reach Kafka. */
export const KAFKA_TASK_QUEUE = 'orders-kafka';
