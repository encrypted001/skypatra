import { MAX_ENTROPY_TOKEN, type EntropySettings } from "./policy";

export function shannonEntropy(value: string): number | undefined {
  if (!value.length || value.length > MAX_ENTROPY_TOKEN) return;
  const frequencies = new Uint16Array(128);
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code > 127) return;
    frequencies[code] = (frequencies[code] ?? 0) + 1;
  }
  let bits = 0;
  // Preserve summation order so policy thresholds make the same decisions.
  for (let code = 0; code < frequencies.length; code++) {
    const frequency = frequencies[code]!;
    if (frequency) {
      const share = frequency / value.length;
      bits -= share * Math.log2(share);
    }
  }
  return bits;
}

export function likelyOpaqueSecret(
  value: string,
  settings: EntropySettings,
): boolean {
  if (
    !settings.enabled ||
    value.length < settings.minLength ||
    value.length > settings.maxLength
  )
    return false;
  if (
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value) ||
    /^(?:[0-9a-f]{32}|[0-9a-f]{40}|[0-9a-f]{64}|[0-9a-f]{128})$/i.test(value) ||
    /^(?:example|sample|dummy|fixture|placeholder|your_|replace_|insert_)/i.test(
      value,
    )
  )
    return false;
  const groups = [/[a-z]/, /[A-Z]/, /\d/, /[-_+~./=]/].filter((pattern) =>
    pattern.test(value),
  ).length;
  if (groups < 3) return false;
  const bits = shannonEntropy(value);
  return bits !== undefined && bits >= settings.minBits;
}
