import { capture, suspected, type Rule } from "./types";
import { providerRules, assignmentRules } from "./providers";
import { entropyRule } from "./entropy-rule";
import { personalRules } from "./personal";
import { financialRules } from "./financial";
import { technicalRules } from "./technical";

const sourceCode: Rule = {
  id: "BIZ-002",
  category: "sourceCode",
  severity: "high",
  priority: 9,
  matches: capture(
    /(?:^|\n)[ \t]{0,8}(?:\/\/|#|\/\*|--)[ \t]{0,8}(?:proprietary|company confidential|internal use only|confidential source code|trade secret)\b[^\r\n]{0,160}\r?\n(?<value>[\s\S]{1,32768})/dgi,
  ),
  assess: (value) =>
    /\b(?:function|class|def|const|import|export|return|interface|package|public|private|var|let|struct|namespace)\b|=>|#include\b/.test(
      value,
    )
      ? suspected
      : undefined,
  explanation:
    "A restricted-use header precedes source code. The remaining excerpt may contain proprietary information.",
  action: "Review the code owner\u2019s sharing policy before sending.",
};

const business: Rule = {
  id: "BIZ-001",
  category: "confidential",
  severity: "high",
  priority: 6,
  matches: capture(
    /\b(?:strictly confidential|confidential document|company confidential|internal only|restricted distribution|confidential (?:company|business|client|customer|employee|project|financial) (?:data|records?|list|details|plan|information)|(?:unreleased|internal) (?:roadmap|financials|pricing|strategy)|trade secret|customer list|payroll details)[ \t]{0,8}[:=][ \t]{0,8}(?<value>[^\r\n]{4,})/dgi,
  ),
  assess: (value) => (value.trim().length >= 4 ? suspected : undefined),
  explanation: "A business confidentiality label precedes a record.",
  action: "Check the sharing policy and remove restricted business details.",
};

const labelSuffix = /["']?[ \t]{0,8}[:=][ \t]{0,8}["']?$/;
let cachedLabels = "";
let labelPattern: RegExp | undefined;

const credential: Rule = {
  id: "SEC-004",
  category: "apiKey",
  severity: "high",
  priority: 10,
  matches: capture(
    /\b[A-Z][A-Z0-9_]{6,63}["']?[ \t]{0,8}[:=][ \t]{0,8}["']?(?<value>[A-Za-z0-9_+./~=-]{16,256})(?![A-Za-z0-9_+./~=-])/dgi,
  ),
  assess: (_, ctx, policy) => {
    const labels = policy.ruleset.credentialLabels.join("|");
    if (!labels) return;
    if (labels !== cachedLabels || !labelPattern) {
      labelPattern = new RegExp("\\b(?:" + labels + ")" + labelSuffix.source);
      cachedLabels = labels;
    }
    return ctx.precededBy(labelPattern) ? suspected : undefined;
  },
  explanation: "The assignment uses a credential label from the local ruleset.",
  action: "Remove the value before sharing.",
};

export const rules = [
  credential,
  sourceCode,
  business,
  ...personalRules,
  ...financialRules,
  ...providerRules,
  ...assignmentRules,
  ...technicalRules,
  entropyRule,
];
