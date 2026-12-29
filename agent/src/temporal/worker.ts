import { NativeConnection, Worker } from '@temporalio/worker';
import path from 'node:path';
import { connectionOptions, namespace } from 'shared/temporal';
import * as activities from './activities.ts';
import { AGENT_TASK_QUEUE } from './names.ts';

const worker = await Worker.create({
  connection: await NativeConnection.connect(connectionOptions),
  namespace,
  taskQueue: AGENT_TASK_QUEUE,
  workflowsPath: path.join(import.meta.dirname, 'workflow.ts'),
  activities,
});
await worker.run();
