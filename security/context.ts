const examples = new Set([
  "changeme",
  "change_me",
  "example",
  "placeholder",
  "sample",
  "dummy",
  "your_api_key_here",
  "your_token_here",
  "your_password_here",
  "redacted",
  "required",
  "true",
  "false",
  "null",
  "undefined",
]);
const placeholder =
  /^(?:\*+|x{4,}|\[(?:redacted[\w_]*|[\w_]+_redacted|sensitive_value_\d+|masked_[\w_]+)\]|\$\{[\w.:-]+\}|\$[A-Z_][A-Z_0-9]*|\{\{\s*[\w.-]+\s*\}\}|(?:your|insert|replace[_-]?with)[_-][a-z0-9_-]{0,96}here)$/i;

export function isExample(value: string) {
  const trimmed = value.trim();
  return (
    !trimmed || examples.has(trimmed.toLowerCase()) || placeholder.test(trimmed)
  );
}

export type Context = {
  precededBy: (label: RegExp) => boolean;
  followedBy: (label: RegExp) => boolean;
};

export function contextAt(text: string, start: number, end: number): Context {
  return {
    precededBy: (label) =>
      label.test(text.slice(Math.max(0, start - 256), start)),
    followedBy: (label) => label.test(text.slice(end, end + 80)),
  };
}

export function hasNonSecretLabel(context: Context) {
  return context.precededBy(
    /(?:\b|_)(?:public|example|sample|dummy|fixture|test[_ -]data|hash|digest|uuid|checksum|encoded|base64|image|signature|identifier)[\w -]{0,50}["']?[ \t]*[:=][ \t]*["']?$/i,
  );
}
