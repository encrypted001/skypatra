import type { Finding } from "./contracts";
import { actionStrength, type PolicyAction } from "./policy";
import { maxRisk } from "./risk";

export type Candidate = Omit<
  Finding,
  "id" | "maskedEvidence" | "policyAction" | "threatCategory" | "manualReview"
> & {
  priority: number;
};
export type Region = { finding: Finding; position: Finding["position"] };

// Exact-span duplicates use the most specific rule metadata. Partially overlapping
// candidates contribute their entire range and most protective action.
export function normalize(
  candidates: Candidate[],
  resolve: (candidate: Candidate) => PolicyAction | undefined,
): Region[] {
  candidates.sort(
    (a, b) =>
      a.position.start - b.position.start ||
      b.position.end - a.position.end ||
      b.priority - a.priority ||
      a.ruleId.localeCompare(b.ruleId),
  );

  const regions: Region[] = [];
  let selected: Candidate | undefined;
  let last: Candidate | undefined;
  let start = 0;
  let end = 0;
  let severity: Candidate["severity"] = "low";
  let action: PolicyAction = "ALLOW";

  function flush() {
    if (!selected) return;
    const candidate = selected;
    regions.push({
      position: { start, end },
      finding: {
        id: `finding-${regions.length + 1}`,
        category: candidate.category,
        domain: candidate.domain,
        sensitiveDataType: candidate.sensitiveDataType,
        confidence: candidate.confidence,
        ruleId: candidate.ruleId,
        ...(candidate.ruleVersion
          ? { ruleVersion: candidate.ruleVersion }
          : {}),
        validationStatus: candidate.validationStatus,
        signal: candidate.signal,
        position: candidate.position,
        explanation: candidate.explanation,
        recommendedAction: candidate.recommendedAction,
        maskedEvidence: "[MASKED]",
        severity,
        policyAction: action,
        threatCategory:
          candidate.domain === "technical" && candidate.category !== "ip"
            ? "credentialExposure"
            : "sensitiveDataExposure",
        manualReview: action === "REVIEW_REQUIRED",
      },
    });
  }

  for (const candidate of candidates) {
    const bounds = candidate.position;
    if (
      last?.position.start === bounds.start &&
      last.position.end === bounds.end
    )
      continue;
    last = candidate;
    const nextAction = resolve(candidate);
    if (!nextAction) continue;
    if (!selected || bounds.start >= end) {
      flush();
      selected = candidate;
      start = bounds.start;
      end = bounds.end;
      severity = candidate.severity;
      action = nextAction;
      continue;
    }
    const size = bounds.end - bounds.start;
    const previousSize = selected.position.end - selected.position.start;
    if (
      size > previousSize ||
      (size === previousSize && candidate.priority > selected.priority)
    ) {
      selected = candidate;
    }
    end = Math.max(end, bounds.end);
    severity = maxRisk(severity, candidate.severity);
    if (actionStrength[nextAction] > actionStrength[action])
      action = nextAction;
  }
  flush();
  return regions;
}
