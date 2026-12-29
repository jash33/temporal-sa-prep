// One call to the model. It either picks tools to run, or gives its final answer.
import OpenAI from 'openai';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems';
import type { Conversation, ToolCall } from './conversation.ts';
import { toolDefinitions } from './tools.ts';

const MODEL = process.env.OPENAI_MODEL || 'gpt-6-luna';

const INSTRUCTIONS = `You are a support agent for a shop that sells hoodies.
Look up the order and track its package before you decide anything.
Refund the order only if its package is lost.
Act on your own. Do not ask the customer questions.
When you are done, reply to the customer in two sentences.`;

export interface ModelReply {
  /** Add these to the conversation, so the model can see them next time. */
  items: Conversation;
  toolCalls: ToolCall[];
  text: string;
}

const openai = new OpenAI();

/** By default, the OpenAI SDK tries a failed request twice more. */
export async function askModel(conversation: Conversation, maxRetries = 2): Promise<ModelReply> {
  console.log('Asking the model...');
  const response = await openai.responses.create(
    { model: MODEL, instructions: INSTRUCTIONS, input: conversation, tools: toolDefinitions },
    { maxRetries },
  );

  return {
    items: toResponseInputItems(response.output),
    toolCalls: response.output.filter((item) => item.type === 'function_call'),
    text: response.output_text,
  };
}
