// Starts the agent, or answers its request for approval:
//
//   node --env-file=.env agent/src/temporal/client.ts start
//   node --env-file=.env agent/src/temporal/client.ts approve
//   node --env-file=.env agent/src/temporal/client.ts refuse
import { Client, Connection } from '@temporalio/client';
import { connectionOptions, namespace, workflowLink } from 'shared/temporal';
import { CUSTOMER_REQUEST } from '../support/conversation.ts';
import { AGENT_TASK_QUEUE, CASE_ID } from './names.ts';
import type { supportAgent } from './workflow.ts';

const connection = await Connection.connect(connectionOptions);
const client = new Client({ connection, namespace });

switch (process.argv[2]) {
  case 'start': {
    const handle = await client.workflow.start<typeof supportAgent>('supportAgent', {
      workflowId: CASE_ID,
      // If the agent is already running, wait for that one instead of starting another.
      workflowIdConflictPolicy: 'USE_EXISTING',
      taskQueue: AGENT_TASK_QUEUE,
      args: [CUSTOMER_REQUEST],
    });
    console.log(`Agent running: ${workflowLink(CASE_ID)}`);
    console.log(await handle.result());
    break;
  }

  case 'approve':
  case 'refuse':
    await client.workflow.getHandle(CASE_ID).signal('reviewRefund', process.argv[2] === 'approve');
    console.log('Sent');
    break;

  default:
    console.error('Use start, approve or refuse');
}

await connection.close();
