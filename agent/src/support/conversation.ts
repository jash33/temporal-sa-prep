// The parts of the agent that are the same in all three versions.
import type {
  ResponseFunctionToolCall,
  ResponseInputItem,
} from 'openai/resources/responses/responses';

/** Everything the model has seen so far. It remembers nothing between calls. */
export type Conversation = ResponseInputItem[];
export type ToolCall = ResponseFunctionToolCall;

export const CUSTOMER_REQUEST = 'My hoodie never arrived. It was order-1001. Please refund me.';

/** Stops an agent that would otherwise go round in circles, spending money. */
export const MAX_TURNS = 10;

export const startConversation = (request: string): Conversation => [
  { role: 'user', content: request },
];

export const toolResult = (call: ToolCall, output: string): ResponseInputItem => ({
  type: 'function_call_output',
  call_id: call.call_id,
  output,
});

/** Refunds move money, so a person has to agree first. */
export const needsApproval = (call: ToolCall) => call.name === 'refundOrder';

export const REFUSED = 'A manager refused this refund. Tell the customer.';
