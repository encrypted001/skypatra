import type { Category, RuleId } from "../categories";
import type { Finding, Policy, Position, Severity } from "../contracts";
import type { Context } from "../context";

export type Assessment = {
  validationStatus: Finding["validationStatus"];
  signal?: Finding["signal"];
  confidence?: Finding["confidence"];
  severity?: Severity;
  sensitiveDataType?: Finding["sensitiveDataType"];
};
export type Rule = {
  id: RuleId;
  category: Category;
  severity: Severity;
  explanation: string;
  action: string;
  matches: (text: string) => Iterable<Position>;
  assess: (
    value: string,
    context: Context,
    policy: Policy,
  ) => Assessment | undefined;
  priority?: number;
  version?: 1;
};

export const suspected: Assessment = {
  validationStatus: "suspected",
  confidence: "moderate",
};
export const format: Assessment = {
  validationStatus: "format-validated",
  confidence: "high",
};
export const checksum: Assessment = {
  validationStatus: "checksum-validated",
  confidence: "high",
};

export function capture(pattern: RegExp, required?: RegExp): Rule["matches"] {
  return function* (text) {
    if (required && !required.test(text)) return;
    for (const match of text.matchAll(pattern)) {
      const bounds = match.indices?.groups;
      const value =
        bounds?.value ?? bounds?.double ?? bounds?.single ?? bounds?.reference;
      if (value) yield { start: value[0], end: value[1] };
    }
  };
}
