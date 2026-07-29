# prompt-hasher

A small command-line hasher for prompt bodies. It normalizes the parts that tend
to drift between prompt revisions before taking a digest, so repeated runs on
the same logical prompt produce the same result.

The normalization rules are deliberately conservative. They are aimed at prompt
collections where whitespace, line endings, and variable spelling change more
often than the instructions themselves.

## Behaviour

- Line endings are converted to LF.
- A leading YAML front matter block is removed when enabled.
- Double-brace variable names are trimmed and lowercased by default.
- Trailing spaces on each line are removed.
- Runs of blank lines collapse to one blank line.
- Optional `--collapse-spaces` folds tabs and repeated spaces in each line.

## Usage

```sh
node --experimental-strip-types src/cli.ts prompts/sqlite-backup.md
node --experimental-strip-types src/cli.ts --json prompts/*.md
node --experimental-strip-types src/cli.ts --manifest hashes.json prompts/*.md
node --experimental-strip-types src/cli.ts --check hashes.json prompts/*.md
```

Plain output is one line per file: `<hash>  <path>`. JSON output wraps the same
entries in an object with the selected algorithm. Manifest mode writes that
object to a file; check mode compares current hashes against it and exits `1`
on a mismatch. Exit code `2` means usage, I/O, or manifest parsing failed.

## Edge cases

- Empty files hash the normalized empty string plus a final newline.
- Front matter is stripped only when the opening fence is the first line.
- Variable case is preserved with `--preserve-variable-case`.
- SHA-256 is the default; `--algo sha1` and `--algo md5` are available for
  compatibility with older prompt registries.

## Tests

```sh
node --experimental-strip-types --test tests/*.test.ts
```
