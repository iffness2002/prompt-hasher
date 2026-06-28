import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DEFAULT_OPTIONS, normalizePrompt } from './normalize.ts';
import type { NormalizeOptions } from './normalize.ts';

export type Algorithm = 'sha256' | 'sha1' | 'md5';

const ALGORITHMS: readonly Algorithm[] = ['sha256', 'sha1', 'md5'];

export function isAlgorithm(value: string): value is Algorithm {
  return (ALGORITHMS as readonly string[]).includes(value);
}

export interface HashEntry {
  path: string;
  hash: string;
  bytes: number;
}

export function canonicalPrompt(
  text: string,
  options: NormalizeOptions = DEFAULT_OPTIONS,
): string {
  return `${normalizePrompt(text, options)}\n`;
}

export function hashText(
  text: string,
  options: NormalizeOptions = DEFAULT_OPTIONS,
  algorithm: Algorithm = 'sha256',
): string {
  const canonical = canonicalPrompt(text, options);
  return createHash(algorithm).update(canonical, 'utf8').digest('hex');
}

export async function hashFile(
  path: string,
  options: NormalizeOptions = DEFAULT_OPTIONS,
  algorithm: Algorithm = 'sha256',
): Promise<HashEntry> {
  const text = await readFile(path, 'utf8');
  const canonical = canonicalPrompt(text, options);
  return {
    path,
    hash: createHash(algorithm).update(canonical, 'utf8').digest('hex'),
    bytes: Buffer.byteLength(canonical, 'utf8'),
  };
}

export async function hashFiles(
  paths: string[],
  options: NormalizeOptions = DEFAULT_OPTIONS,
  algorithm: Algorithm = 'sha256',
): Promise<HashEntry[]> {
  const entries: HashEntry[] = [];
  for (const path of paths) {
    entries.push(await hashFile(path, options, algorithm));
  }
  return entries;
}
