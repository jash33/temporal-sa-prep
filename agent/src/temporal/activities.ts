// The steps that touch the outside world: calling the model and running tools.
import type { Conversation } from '../support/conversation.ts';
import * as model from '../support/model.ts';

export { runTool } from '../support/tools.ts';

/** Temporal does the retries, so the OpenAI SDK's own are turned off. */
export const askModel = (conversation: Conversation) => model.askModel(conversation, 0);
