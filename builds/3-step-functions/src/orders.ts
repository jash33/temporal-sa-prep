// What the shop does: place an order and review it. The web server calls this.
import { SFN, TaskTimedOut, type ExecutionListItem } from '@aws-sdk/client-sfn';
import { db } from 'shared/dynamo';
import { newOrderId } from 'shared/order-id';
import type { Decision, OrderProcess, OrderSummary } from 'shared/order-process';
import { STATE_MACHINE, TOKENS_TABLE } from './names.ts';

const RECENT_ORDERS = 10;

const sfn = new SFN();

async function placeOrder(): Promise<string> {
  const orderId = newOrderId();
  await sfn.startExecution({
    stateMachineArn: await findStateMachine(),
    name: orderId,
    input: JSON.stringify({ orderId }),
  });
  return orderId;
}

async function reviewOrder(orderId: string, decision: Decision): Promise<boolean> {
  // Deleting the token returns it, so only one review can ever use it.
  const { Attributes } = await db.delete({
    TableName: TOKENS_TABLE,
    Key: { orderId },
    ReturnValues: 'ALL_OLD',
  });
  if (!Attributes) return false;

  try {
    await sfn.sendTaskSuccess({ taskToken: Attributes.token, output: JSON.stringify(decision) });
    return true;
  } catch (error) {
    if (error instanceof TaskTimedOut) return false;
    throw error;
  }
}

async function listOrders(): Promise<OrderSummary[]> {
  const { executions = [] } = await sfn.listExecutions({
    stateMachineArn: await findStateMachine(),
    maxResults: RECENT_ORDERS,
  });
  return Promise.all(executions.map(summarize));
}

async function summarize(execution: ExecutionListItem): Promise<OrderSummary> {
  const orderId = execution.name!;
  return {
    orderId,
    status: await getStatus(orderId, execution),
    placedAt: execution.startDate!.toISOString(),
  };
}

async function getStatus(orderId: string, execution: ExecutionListItem): Promise<string> {
  if (execution.status === 'RUNNING') {
    const { Item } = await db.get({ TableName: TOKENS_TABLE, Key: { orderId } });
    return Item ? 'waiting for review' : 'in progress';
  }
  if (execution.status !== 'SUCCEEDED') return 'failed';

  const { output } = await sfn.describeExecution({ executionArn: execution.executionArn });
  return JSON.parse(output!).status;
}

let stateMachineArn: string | undefined;

async function findStateMachine(): Promise<string> {
  if (!stateMachineArn) {
    const { stateMachines = [] } = await sfn.listStateMachines();
    stateMachineArn = stateMachines.find(({ name }) => name === STATE_MACHINE)?.stateMachineArn;
  }
  if (!stateMachineArn) throw new Error('Deploy the StepFunctions stack first');
  return stateMachineArn;
}

export const stepFunctions: OrderProcess = { placeOrder, reviewOrder, listOrders };
