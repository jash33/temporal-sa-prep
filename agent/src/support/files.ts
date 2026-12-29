// Stands in for a database: small text files in agent/data, which Git ignores.
import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const FOLDER = path.join(import.meta.dirname, '../../data');

export async function read(name: string): Promise<string | undefined> {
  try {
    return await readFile(path.join(FOLDER, name), 'utf8');
  } catch {
    return undefined;
  }
}

export async function write(name: string, text: string): Promise<void> {
  await mkdir(FOLDER, { recursive: true });
  await writeFile(path.join(FOLDER, name), text);
}

export async function append(name: string, line: string): Promise<void> {
  await mkdir(FOLDER, { recursive: true });
  await appendFile(path.join(FOLDER, name), `${line}\n`);
}

export const remove = (name: string) => rm(path.join(FOLDER, name), { force: true });
