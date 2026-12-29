// What the shop does: place an order and review it. The web server calls this.
import { Client, Connection, WorkflowNotFoundError } from '@temporalio/client';
import { publish } from 'shared/kafka';
import { newOrderId } from 'shared/order-id';
import type { Decision, OrderProcess, OrderSummary } from 'shared/order-process';
import { connectionOptions, namespace, workflowLink } from 'shared/temporal';
import { REQUESTS_TOPIC } from './names.ts';

const RECENT_ORDERS = 50;

// Connects on first use, so the page still works for the other builds.
const client = new Client({ connection: Connection.lazy(connectionOptions), namespace });

async function placeOrder(): Promise<string> {
  const orderId = newOrderId();
  await publish(REQUESTS_TOPIC, orderId, { orderId });
  return orderId;
}

async function reviewOrder(orderId: string, decision: Decision): Promise<boolean> {
  try {
    await client.workflow.getHandle(orderId).signal('review', decision);
    return true;
  } catch (error) {
    if (error instanceof WorkflowNotFoundError) return false;
    throw error;
  }
}

async function listOrders(): Promise<OrderSummary[]> {
  const orders: OrderSummary[] = [];

  for await (const workflow of client.workflow.list({ query: 'WorkflowType = "orderProcess"' })) {
    orders.push({
      orderId: workflow.workflowId,
      status: String(workflow.memo?.status ?? 'starting'),
      placedAt: workflow.startTime.toISOString(),
      link: workflowLink(workflow.workflowId),
    });
    if (orders.length === RECENT_ORDERS) break;
  }
  return orders;
}

async function repeatApproval(orderId: string): Promise<void> {
  await reviewOrder(orderId, 'approve');
}

export const temporalOrders: OrderProcess = {
  placeOrder,
  reviewOrder,
  listOrders,
  repeatApproval,
};
