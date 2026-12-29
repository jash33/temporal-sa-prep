import { Kafka, logLevel, Partitioners } from 'kafkajs';

export const kafka = new Kafka({
  clientId: 'temporal-sa-prep',
  brokers: ['localhost:9092'],
  logLevel: logLevel.ERROR,
});

const producer = kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner });

/** Messages with the same key go to the same partition, so they stay in order. */
export async function publish(topic: string, key: string, message: object): Promise<void> {
  await producer.connect(); // Does nothing if it's already connected.
  await producer.send({ topic, messages: [{ key, value: JSON.stringify(message) }] });
}

export async function createTopics(...topics: string[]): Promise<void> {
  const admin = kafka.admin();
  await admin.connect();
  await admin.createTopics({ topics: topics.map((topic) => ({ topic, numPartitions: 3 })) });
  await admin.disconnect();
}
