// Version 2: the same loop, but it saves the conversation after every step. If
// it crashes, run it again and it carries on from the last save.
import { askManager } from './support/ask-manager.ts';
import {
  CUSTOMER_REQUEST,
  MAX_TURNS,
  needsApproval,
  REFUSED,
  startConversation,
  toolResult,
  type Conversation,
  type ToolCall,
} from './support/conversation.ts';
import { read, remove, write } from './support/files.ts';
import { askModel } from './support/model.ts';
import { runTool } from './support/tools.ts';

const SAVE_FILE = 'conversation.json';

async function runAgent(request: string): Promise<string> {
  const conversation = await load(request);

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    // A crash can leave tool calls that were asked for but never answered.
    for (const call of findUnansweredCalls(conversation)) {
      conversation.push(toolResult(call, await answer(call)));
      await save(conversation);
    }

    const reply = await askModel(conversation);
    conversation.push(...reply.items);
    await save(conversation);

    if (reply.toolCalls.length === 0) {
      await remove(SAVE_FILE);
      return reply.text;
    }
  }
  throw new Error(`The agent did not finish in ${MAX_TURNS} turns`);
}

async function load(request: string): Promise<Conversation> {
  const saved = await read(SAVE_FILE);
  if (!saved) return startConversation(request);

  console.log('Found a saved conversation, carrying on from there');
  return JSON.parse(saved) as Conversation;
}

const save = (conversation: Conversation) =>
  write(SAVE_FILE, JSON.stringify(conversation, null, 2));

function findUnansweredCalls(conversation: Conversation): ToolCall[] {
  const answered = new Set(
    conversation
      .filter((item) => item.type === 'function_call_output')
      .map((result) => result.call_id),
  );
  return conversation
    .filter((item) => item.type === 'function_call')
    .filter((call) => !answered.has(call.call_id));
}

async function answer(call: ToolCall): Promise<string> {
  if (needsApproval(call) && !(await askManager())) return REFUSED;
  return runTool(call);
}

console.log(await runAgent(CUSTOMER_REQUEST));
