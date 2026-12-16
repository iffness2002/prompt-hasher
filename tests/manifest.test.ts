import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../src/cli.ts';

test('check mode reports a changed prompt', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'phash-check-'));
  const prompt = join(dir, 'prompt.md');
  const manifest = join(dir, 'hashes.json');
  try {
    await writeFile(prompt, 'Use alpha\n', 'utf8');
    const writeCode = await run(
      ['--manifest', manifest, prompt],
      () => undefined,
      () => undefined,
    );
    assert.equal(writeCode, 0);
    await writeFile(prompt, 'Use beta\n', 'utf8');
    const errors: string[] = [];
    const checkCode = await run(
      ['--check', manifest, prompt],
      () => undefined,
      (line) => errors.push(line),
    );
    assert.equal(checkCode, 1);
    assert.ok(errors.some((line) => line.includes(prompt)));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
