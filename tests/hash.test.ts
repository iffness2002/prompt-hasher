import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_OPTIONS,
  normalizeNewlines,
  normalizePrompt,
  normalizeVariables,
} from '../src/normalize.ts';
import { hashFiles, hashText } from '../src/hash.ts';
import { parseArgs } from '../src/cli.ts';

const open = '{' + '{';
const close = '}' + '}';

function variable(name: string): string {
  return `${open}${name}${close}`;
}

test('normalizes CRLF and CR line endings', () => {
  assert.equal(normalizeNewlines('a\r\nb\rc'), 'a\nb\nc');
});

test('trims and lowercases variable names', () => {
  assert.equal(
    normalizeVariables(`Hello ${variable(' Name ')} and ${variable('USER_ID')}`, true),
    `Hello ${variable('name')} and ${variable('user_id')}`,
  );
});

test('preserves variable case when requested', () => {
  assert.equal(normalizeVariables(variable(' Name '), false), variable('Name'));
});

test('strips leading front matter', () => {
  const input = '---\ntitle: backup\n---\nBody\n';
  assert.equal(normalizePrompt(input), 'Body');
});

test('keeps front matter when disabled', () => {
  const options = { ...DEFAULT_OPTIONS, stripFrontMatter: false };
  assert.match(normalizePrompt('---\ntitle: x\n---\nBody', options), /^---/);
});

test('collapses blank runs and trailing spaces', () => {
  assert.equal(normalizePrompt('A  \n\n\n\nB\n'), 'A\n\nB');
});

test('can collapse internal spaces', () => {
  const options = { ...DEFAULT_OPTIONS, collapseSpaces: true };
  assert.equal(normalizePrompt('A\t  B\nC', options), 'A B\nC');
});

test('normalization is idempotent', () => {
  const once = normalizePrompt(`A  \n\n\nB ${variable(' Var ')}\n`);
  assert.equal(normalizePrompt(once), once);
});

test('variable spacing does not change the hash', () => {
  const left = hashText(`Use ${variable(' Name ')} now`);
  const right = hashText(`Use ${variable('Name')} now`);
  assert.equal(left, right);
});

test('different bodies produce different hashes', () => {
  assert.notEqual(hashText('alpha'), hashText('beta'));
});

test('hash files returns deterministic entries', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'phash-'));
  try {
    const first = join(dir, 'a.md');
    const second = join(dir, 'b.md');
    await writeFile(first, `A ${variable(' Value ')}\n`, 'utf8');
    await writeFile(second, `A ${variable('Value')}\n`, 'utf8');
    const entries = await hashFiles([first, second]);
    assert.equal(entries.length, 2);
    assert.equal(entries[0]?.hash, entries[1]?.hash);
    assert.ok((entries[0]?.bytes ?? 0) > 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('parseArgs reads cli flags', () => {
  const options = parseArgs([
    '--algo',
    'sha1',
    '--json',
    '--collapse-spaces',
    'prompt.md',
  ]);
  assert.equal(options.algorithm, 'sha1');
  assert.equal(options.json, true);
  assert.equal(options.collapseSpaces, true);
  assert.deepEqual(options.files, ['prompt.md']);
});
