// The tools the model can pick, and the fake systems behind them.
import type { FunctionTool } from 'openai/resources/responses/responses';
import { setTimeout as sleep } from 'node:timers/promises';
import type { ToolCall } from './conversation.ts';
import { sendRefund } from './refunds.ts';

const SLOW_MS = 8_000;

type Tool = (orderId: string, call: ToolCall) => Promise<string>;

const tools: Record<string, Tool> = {
  lookUpOrder: async (orderId) => `${orderId}: 1 hoodie, $40, paid, shipped 3 weeks ago`,

  trackPackage: async (orderId) => {
    await sleep(SLOW_MS);
    return `The package for ${orderId} was lost by the carrier`;
  },

  refundOrder: async (orderId, call) => {
    await sendRefund(orderId, call.call_id);
    // The money has moved, but the agent doesn't know that yet.
    await sleep(SLOW_MS);
    return `Refunded $40 for ${orderId}`;
  },
};

export const toolDefinitions: FunctionTool[] = [
  defineTool('lookUpOrder', 'Get the details of an order'),
  defineTool('trackPackage', 'Find out where the package for an order is'),
  defineTool('refundOrder', 'Give the customer their money back for an order'),
];

/** Every tool takes one argument: the order ID. */
function defineTool(name: string, description: string): FunctionTool {
  return {
    type: 'function',
    name,
    description,
    strict: true,
    parameters: {
      type: 'object',
      properties: { orderId: { type: 'string' } },
      required: ['orderId'],
      additionalProperties: false,
    },
  };
}

export async function runTool(call: ToolCall): Promise<string> {
  const { orderId } = JSON.parse(call.arguments) as { orderId: string };
  console.log(`Running ${call.name} for ${orderId}...`);

  const tool = tools[call.name];
  return tool ? tool(orderId, call) : `There is no tool called ${call.name}`;
}
