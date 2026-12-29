// Version 3: the same loop as version 1, as a Workflow. Compare it with
// plain-loop.ts. There is no saving or loading here, but it survives a crash.
import { condition, defineSignal, proxyActivities, setHandler } from '@temporalio/workflow';
import {
  MAX_TURNS,
  needsApproval,
  REFUSED,
  startConversation,
  toolResult,
  type ToolCall,
} from '../support/conversation.ts';
import type * as activities from './activities.ts';

const { askModel } = proxyActivities<typeof activities>({
  startToCloseTimeout: '2 minutes',
  // Trying again can't fix a bad API key or a bad request.
  retry: {
    nonRetryableErrorTypes: ['AuthenticationError', 'BadRequestError', 'NotFoundError'],
  },
});

const { runTool } = proxyActivities<typeof activities>({ startToCloseTimeout: '20 seconds' });

export const reviewRefund = defineSignal<[boolean]>('reviewRefund');

export async function supportAgent(request: string): Promise<string> {
  let approved: boolean | undefined;
  setHandler(reviewRefund, (value) => {
    approved = value;
  });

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

  async function answer(call: ToolCall): Promise<string> {
    if (needsApproval(call)) {
      // This can wait for days. Nothing has to stay running in the meantime.
      await condition(() => approved !== undefined);
      if (!approved) return REFUSED;
    }
    return runTool(call);
  }
}
