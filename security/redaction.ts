import { placeholders } from "./categories";
import type { Region } from "./normalize";
import type { Strategy } from "./policy";

const commonSuffixes = new Set(["com", "org", "net", "edu", "gov"]);

function categoryMarker(finding: Region["finding"]) {
  if (finding.domain === "financial") return "[FINANCIAL_DATA_REDACTED]";
  if (["accessToken", "jwt", "authorization"].includes(finding.category))
    return "[TOKEN_REDACTED]";
  const type = placeholders[finding.category].slice(10, -1);
  return `[${type}_REDACTED]`;
}

function permittedFragment(value: string, region: Region): string | undefined {
  const finding = region.finding;
  if (
    region.position.start !== finding.position.start ||
    region.position.end !== finding.position.end ||
    finding.policyAction === "REVIEW_REQUIRED"
  )
    return;
  if (finding.category === "email") {
    const suffix = value.slice(value.lastIndexOf(".") + 1).toLowerCase();
    if (commonSuffixes.has(suffix)) return `[MASKED_EMAIL].${suffix}`;
  }
  if (
    finding.category === "card" &&
    finding.validationStatus === "checksum-validated"
  ) {
    return `[MASKED_CARD_${value.replace(/\D/g, "").slice(-4)}]`;
  }
}

function structuredJson(text: string): boolean {
  if (!/^\s*[{[]/.test(text)) return false;
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

export function redact(
  text: string,
  regions: readonly Region[],
  strategy: Strategy,
) {
  const chunks: string[] = [];
  const stable = new Map<string, string>();
  let cursor = 0;
  let retained = 0;
  let warned = 0;
  let required = 0;
  let partial = 0;
  let isJson: boolean | undefined;
  let jsonCursor = 0;
  let quoted = false;
  let escaped = false;
  const explicitYaml =
    /^\uFEFF?(?:%YAML [^\r\n]+\r?\n)?---[ \t]*(?:\r?\n|$)/.test(text);

  function inJsonString(offset: number) {
    for (; jsonCursor < offset; jsonCursor++) {
      const char = text[jsonCursor];
      if (escaped) escaped = false;
      else if (quoted && char === "\\") escaped = true;
      else if (char === '"') quoted = !quoted;
    }
    return quoted;
  }

  for (const region of regions) {
    const { position, finding } = region;
    if (finding.policyAction === "ALLOW" || finding.policyAction === "WARN") {
      if (finding.policyAction === "ALLOW") retained++;
      else warned++;
      continue;
    }
    if (finding.policyAction === "REVIEW_REQUIRED") required++;
    const value = text.slice(position.start, position.end);
    let replacement = placeholders[finding.category];
    if (strategy === "category") replacement = categoryMarker(finding);
    if (strategy === "partial") {
      const fragment = permittedFragment(value, region);
      if (fragment) {
        replacement = fragment;
        partial++;
      }
    }
    if (strategy === "consistent") {
      const marker =
        stable.get(value) ?? `[SENSITIVE_VALUE_${stable.size + 1}]`;
      stable.set(value, marker);
      replacement = marker;
    }
    // A whole unquoted JSON number becomes a string placeholder. Other source
    // characters keep their exact bytes, including indentation and line endings.
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) {
      isJson ??= structuredJson(text);
      if (
        isJson &&
        !inJsonString(position.start) &&
        /[:[,]\s*$/.test(
          text.slice(Math.max(cursor, position.start - 32), position.start),
        ) &&
        /^\s*[,}\]]/.test(text.slice(position.end, position.end + 32))
      ) {
        replacement = JSON.stringify(replacement);
      }
    }
    if (explicitYaml && !value.includes("\n")) {
      const lookbehind = Math.max(0, position.start - 120);
      const prefix = text.slice(lookbehind, position.start);
      const newline = prefix.lastIndexOf("\n");
      const after = text.slice(position.end, position.end + 120);
      if (
        (lookbehind === 0 || newline >= 0) &&
        /^[ \t]*(?:-[ \t]+)?[a-z0-9_.-]+:[ \t]+$/i.test(
          prefix.slice(newline + 1),
        ) &&
        /^[ \t]*(?:#[^\r\n]*)?(?:\r?\n|$)/.test(after)
      ) {
        replacement = JSON.stringify(replacement);
      }
    }
    chunks.push(text.slice(cursor, position.start), replacement);
    cursor = position.end;
  }

  chunks.push(text.slice(cursor));
  return { text: chunks.join(""), retained, warned, required, partial };
}
