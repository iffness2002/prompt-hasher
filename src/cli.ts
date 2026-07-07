import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashFiles, isAlgorithm } from './hash.ts';
import { DEFAULT_OPTIONS } from './normalize.ts';
import type { Algorithm, HashEntry } from './hash.ts';
import type { NormalizeOptions } from './normalize.ts';

interface CliOptions extends NormalizeOptions {
  algorithm: Algorithm;
  json: boolean;
  manifest: string | null;
  check: string | null;
  quiet: boolean;
  help: boolean;
  files: string[];
}

function usage(): string {
  return [
    'Usage: phash [options] <prompt.md...>',
    '',
    'Options:',
    '  --algo <name>            sha256, sha1, or md5',
    '  --json                   print a JSON manifest',
    '  --manifest <path>        write a JSON manifest',
    '  --check <path>           compare against a manifest',
    '  --collapse-spaces        fold runs of spaces and tabs',
    '  --keep-front-matter      do not strip leading YAML front matter',
    '  --preserve-variable-case keep variable names as written',
    '  --no-collapse-blank      keep repeated blank lines',
    '  --quiet                  suppress plain output',
    '  --help                   show this text',
  ].join('\n');
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    ...DEFAULT_OPTIONS,
    algorithm: 'sha256',
    json: false,
    manifest: null,
    check: null,
    quiet: false,
    help: false,
    files: [],
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help') {
      options.help = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--quiet') {
      options.quiet = true;
    } else if (arg === '--collapse-spaces') {
      options.collapseSpaces = true;
    } else if (arg === '--keep-front-matter') {
      options.stripFrontMatter = false;
    } else if (arg === '--preserve-variable-case') {
      options.lowercaseVariables = false;
    } else if (arg === '--no-collapse-blank') {
      options.collapseBlankLines = false;
    } else if (arg === '--algo' || arg === '--manifest' || arg === '--check') {
      const value = argv[index + 1];
      if (!value) {
        throw new Error(`${arg} requires a value`);
      }
      index += 1;
      if (arg === '--algo') {
        if (!isAlgorithm(value)) {
          throw new Error(`unsupported algorithm: ${value}`);
        }
        options.algorithm = value;
      } else if (arg === '--manifest') {
        options.manifest = value;
      } else {
        options.check = value;
      }
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      options.files.push(arg);
    }
  }
  return options;
}

interface Manifest {
  version: number;
  algorithm: Algorithm;
  entries: HashEntry[];
}

export async function run(
  argv: string[],
  out: (line: string) => void = console.log,
  err: (line: string) => void = console.error,
): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    err(error instanceof Error ? error.message : String(error));
    return 2;
  }
  if (options.help) {
    out(usage());
    return 0;
  }
  if (options.files.length === 0) {
    err(usage());
    return 2;
  }
  try {
    const entries = await hashFiles(options.files, options, options.algorithm);
    if (options.check) {
      const raw = await readFile(options.check, 'utf8');
      const manifest = JSON.parse(raw) as Manifest;
      if (manifest.algorithm !== options.algorithm) {
        err(`algorithm mismatch: manifest uses ${manifest.algorithm}`);
        return 2;
      }
      const expected = new Map(manifest.entries.map((entry) => [entry.path, entry.hash]));
      let mismatches = 0;
      for (const entry of entries) {
        const wanted = expected.get(entry.path);
        if (wanted !== entry.hash) {
          mismatches += 1;
          err(`${entry.path}: ${wanted ?? 'missing'} != ${entry.hash}`);
        }
      }
      return mismatches === 0 ? 0 : 1;
    }
    const manifest: Manifest = { version: 1, algorithm: options.algorithm, entries };
    if (options.manifest) {
      await writeFile(options.manifest, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    }
    if (options.json) {
      out(JSON.stringify(manifest, null, 2));
    } else if (!options.quiet) {
      for (const entry of entries) {
        out(`${entry.hash}  ${entry.path}`);
      }
    }
    return 0;
  } catch (error) {
    err(error instanceof Error ? error.message : String(error));
    return 2;
  }
}

const invoked = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href === import.meta.url
  : false;

if (invoked) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
