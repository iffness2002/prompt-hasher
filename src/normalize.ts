export interface NormalizeOptions {
  collapseSpaces: boolean;
  collapseBlankLines: boolean;
  stripFrontMatter: boolean;
  lowercaseVariables: boolean;
}

export const DEFAULT_OPTIONS: NormalizeOptions = {
  collapseSpaces: false,
  collapseBlankLines: true,
  stripFrontMatter: true,
  lowercaseVariables: true,
};

const VAR_OPEN = '{' + '{';
const VAR_CLOSE = '}' + '}';
const VARIABLE_PATTERN = new RegExp(
  `${VAR_OPEN}\\s*([A-Za-z0-9_.-]+)\\s*${VAR_CLOSE}`,
  'g',
);

export function normalizeNewlines(input: string): string {
  return input.replace(/\r\n?/g, '\n');
}

export function normalizeVariables(
  input: string,
  lowercase: boolean,
): string {
  return input.replace(VARIABLE_PATTERN, (_match, name: string) => {
    const label = lowercase ? name.toLowerCase() : name;
    return `${VAR_OPEN}${label}${VAR_CLOSE}`;
  });
}

export function stripFrontMatter(input: string): string {
  const lines = input.split('\n');
  if (lines[0]?.trim() !== '---') {
    return input;
  }
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (end === -1) {
    return input;
  }
  return lines.slice(end + 1).join('\n');
}

export function collapseBlankRuns(input: string): string {
  return input.replace(/\n{3,}/g, '\n\n');
}

export function normalizePrompt(
  input: string,
  options: NormalizeOptions = DEFAULT_OPTIONS,
): string {
  let text = normalizeNewlines(input);
  if (options.stripFrontMatter) {
    text = stripFrontMatter(text);
  }
  text = normalizeVariables(text, options.lowercaseVariables);
  text = text
    .split('\n')
    .map((line) => {
      const trimmed = line.replace(/[ \t]+$/g, '');
      return options.collapseSpaces ? trimmed.replace(/[ \t]+/g, ' ') : trimmed;
    })
    .join('\n');
  if (options.collapseBlankLines) {
    text = collapseBlankRuns(text);
  }
  return text.trim();
}
