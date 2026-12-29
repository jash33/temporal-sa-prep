// Fails if any of the given files looks like it holds a secret.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const SECRETS = {
  'AWS access key': /\b(AKIA|ASIA)[A-Z0-9]{16}\b/,
  'AWS secret key': /aws_?(secret_?access_?key|session_?token)["']?\s*[:=]\s*["']?[\w/+=]{40}/i,
  'AWS account number': /arn:aws[\w-]*:[\w-]*:[\w-]*:\d{12}:/,
  'Temporal API key or other JWT': /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/,
  'OpenAI API key': /\bsk-[\w-]{20,}/,
  'GitHub token': /\b(gh[pousr]_\w{36}|github_pat_\w{40,})/,
  'Private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
};

function findSecret(file: string): string | undefined {
  const name = basename(file);
  if (name.startsWith('.env') && name !== '.env.example') return '.env file';

  const text = readFileSync(file, 'utf8');
  return Object.entries(SECRETS).find(([, pattern]) => pattern.test(text))?.[0];
}

for (const file of process.argv.slice(2)) {
  const secret = findSecret(file);
  if (!secret) continue;
  console.error(`Blocked: ${file} looks like it contains a secret (${secret}).`);
  process.exitCode = 1;
}
