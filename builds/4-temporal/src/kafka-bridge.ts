// The edges of the process: Kafka events come in as Workflows, and finished
// orders go out as Kafka events.
import { Client, Connection, WorkflowExecutionAlreadyStartedError } from '@temporalio/client';
import { NativeConnection, Worker } from '@temporalio/worker';
import { createTopics, kafka } from 'shared/kafka';
import { connectionOptions, namespace } from 'shared/temporal';
import * as activities from './kafka-activities.ts';
import { COMPLETED_TOPIC, KAFKA_TASK_QUEUE, ORDERS_TASK_QUEUE, REQUESTS_TOPIC } from './names.ts';
import type { orderProcess } from './workflow.ts';

await createTopics(REQUESTS_TOPIC, COMPLETED_TOPIC);
await startOrdersFromKafka();
await publishCompletedOrders();

async function startOrdersFromKafka(): Promise<void> {
  const connection = await Connection.connect(connectionOptions);
  const client = new Client({ connection, namespace });

  const consumer = kafka.consumer({ groupId: 'temporal-bridge' });
  await consumer.connect();
  await consumer.subscribe({ topic: REQUESTS_TOPIC, fromBeginning: true });
  await consumer.run({
    eachMessage: async ({ message }) => {
      const { orderId } = JSON.parse(message.value!.toString()) as { orderId: string };
      await startOrder(client, orderId);
    },
  });
}

/** The order ID is the Workflow ID, so a repeated event can't start a second order. */
async function startOrder(client: Client, orderId: string): Promise<void> {
  try {
    await client.workflow.start<typeof orderProcess>('orderProcess', {
      workflowId: orderId,
      workflowIdReusePolicy: 'REJECT_DUPLICATE',
      taskQueue: ORDERS_TASK_QUEUE,
      args: [orderId],
    });
    console.log(`${orderId}: started`);
  } catch (error) {
    if (!(error instanceof WorkflowExecutionAlreadyStartedError)) throw error;
    console.log(`${orderId}: already started, ignored`);
  }
}

async function publishCompletedOrders(): Promise<void> {
  const worker = await Worker.create({
    connection: await NativeConnection.connect(connectionOptions),
    namespace,
    taskQueue: KAFKA_TASK_QUEUE,
    activities,
  });
  await worker.run();
}
