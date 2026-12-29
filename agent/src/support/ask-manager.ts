// Asks for approval in the terminal. The program has to stay open until someone answers.
import { createInterface } from 'node:readline/promises';

export async function askManager(): Promise<boolean> {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question('Manager: approve this refund? (y/n) ');
  terminal.close();
  return answer.trim().toLowerCase() === 'y';
}
