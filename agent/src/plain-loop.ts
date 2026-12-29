// Version 1: the agent loop on its own. Everything is in memory, so a crash
// loses the whole conversation.
import { askManager } from './support/ask-manager.ts';
import {
  CUSTOMER_REQUEST,
  MAX_TURNS,
  needsApproval,
  REFUSED,
  startConversation,
  toolResult,
  type ToolCall,
} from './support/conversation.ts';
import { askModel } from './support/model.ts';
import { runTool } from './support/tools.ts';

async function runAgent(request: string): Promise<string> {
  const conversation = startConversation(request);

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const reply = await askModel(conversation);
    conversation.push(...reply.items);
    if (reply.toolCalls.length === 0) return reply.text;

    for (const call of reply.toolCalls) {
      conversation.push(toolResult(call, await answer(call)));
    }
  }
  throw new Error(`The agent did not finish in ${MAX_TURNS} turns`);
}

async function answer(call: ToolCall): Promise<string> {
  if (needsApproval(call) && !(await askManager())) return REFUSED;
  return runTool(call);
}

console.log(await runAgent(CUSTOMER_REQUEST));
