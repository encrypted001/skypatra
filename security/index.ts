import { categoryDetails } from "./categories";
import { contextAt, isExample } from "./context";
import {
  allowlistSchema,
  defaultPolicy,
  inspectionInputSchema,
  MAX_FINDINGS,
  policySchema,
  type Inspection,
  type InspectionTiming,
  type InspectionEventFinding,
} from "./contracts";
import { normalize, type Candidate } from "./normalize";
import { actionStrength, selectAction } from "./policy";
import { redact } from "./redaction";
import { assessRisk, classify, maxRisk, overallRisk, rank } from "./risk";
import { rules } from "./rules";
import { inspectThreats } from "./threats/inspect";
import { normalizePrompt } from "./threats/text";

export { RULESET_VERSION } from "./version";

export function inspect(
  input: unknown,
  options: unknown = defaultPolicy,
  reviewedOccurrences: unknown = [],
  profile?: (timing: InspectionTiming) => void,
): Inspection {
  const started = profile ? performance.now() : 0;
  const parsedText = inspectionInputSchema.safeParse(input);
  const parsedPolicy = policySchema.safeParse(options);
  const parsedAllowlist = allowlistSchema.safeParse(reviewedOccurrences);
  if (
    !parsedText.success ||
    !parsedPolicy.success ||
    !parsedAllowlist.success
  ) {
    throw new Error("Invalid inspection input or preferences.");
  }

  const text = parsedText.data;
  const policy = parsedPolicy.data;
  const allowances = parsedAllowlist.data;
  if (text.length > policy.maxInputLength)
    throw new Error("Input exceeds the configured limit.");
  if (allowances.some(({ position }) => position.end > text.length)) {
    throw new Error("Invalid reviewed match position.");
  }

  const normalizationStart = profile ? performance.now() : 0;
  const normalizedPrompt = policy.enabledThreatCategories.length
    ? normalizePrompt(text)
    : undefined;
  const normalizationMs = profile ? performance.now() - normalizationStart : 0;
  const enabled = new Set(policy.enabledCategories);
  const excluded = new Set(policy.excludedRules);
  const candidates: Candidate[] = [];
  for (const rule of rules) {
    if (
      !enabled.has(rule.category) ||
      excluded.has(rule.id) ||
      (rule.id === "SEC-003" && !policy.entropy.enabled)
    )
      continue;
    for (const position of rule.matches(text)) {
      const value = text.slice(position.start, position.end);
      if (isExample(value)) continue;
      const assessment = rule.assess(
        value,
        contextAt(text, position.start, position.end),
        policy,
      );
      if (!assessment) continue;
      candidates.push({
        category: rule.category,
        domain: categoryDetails[rule.category][0],
        sensitiveDataType: assessment.sensitiveDataType ?? rule.category,
        severity: classify(
          policy,
          rule.category,
          assessment.severity ?? rule.severity,
        ),
        confidence: assessment.confidence ?? "moderate",
        ruleId: rule.id,
        ...(rule.version ? { ruleVersion: rule.version } : {}),
        validationStatus: assessment.validationStatus,
        signal:
          assessment.signal ??
          (assessment.validationStatus === "suspected"
            ? "unverified"
            : "format"),
        position,
        explanation: rule.explanation,
        recommendedAction: rule.action,
        priority: rule.priority ?? 0,
      });
    }
  }

  let reviewedCount = 0;
  const regions = normalize(candidates, (candidate) => {
    const { start, end } = candidate.position;
    if (
      allowances.some(
        ({ category, ruleId, position }) =>
          category === candidate.category &&
          (!ruleId || ruleId === candidate.ruleId) &&
          position.end - position.start === end - start &&
          text.slice(position.start, position.end) === text.slice(start, end),
      )
    ) {
      reviewedCount++;
      return;
    }
    return selectAction(policy.actionRules, candidate);
  });
  const findings = regions.map(({ finding }) => finding);
  const totals = { personal: 0, financial: 0, technical: 0 };
  for (const { domain } of findings) totals[domain]++;
  const threatStart = profile ? performance.now() : 0;
  const threats = inspectThreats(text, policy, normalizedPrompt);
  const threatMs = profile
    ? normalizationMs + performance.now() - threatStart
    : 0;
  let risk = overallRisk(findings);
  if (threats.risk) risk = maxRisk(risk, threats.risk);
  let eventFinding: InspectionEventFinding | undefined;
  const categoryCounts: NonNullable<Inspection["categoryCounts"]> = {};
  for (const finding of [...threats.findings, ...findings]) {
    const category =
      "threatCategory" in finding ? finding.threatCategory : finding.category;
    categoryCounts[category] = (categoryCounts[category] ?? 0) + 1;
    if (
      !eventFinding ||
      rank(finding.severity) > rank(eventFinding.severity) ||
      (finding.severity === eventFinding.severity &&
        actionStrength[finding.policyAction] >
          actionStrength[eventFinding.policyAction])
    ) {
      if ("threatCategory" in finding) {
        const {
          ruleId,
          severity,
          policyAction,
          threatCategory: category,
        } = finding;
        eventFinding = {
          category,
          ruleId,
          severity,
          policyAction,
          confidence: finding.confidence,
        };
      } else {
        const { ruleId, severity, policyAction, category } = finding;
        eventFinding = {
          category,
          ruleId,
          severity,
          policyAction,
          confidence: finding.confidence,
        };
      }
    }
  }
  const beforeRedaction = profile ? performance.now() : 0;
  const output = redact(text, regions, policy.strategy);
  profile?.({
    detectionMs: beforeRedaction - started,
    redactionMs: performance.now() - beforeRedaction,
    threatMs,
  });
  const retained = output.retained + reviewedCount;
  const redactedCount = regions.length - output.retained - output.warned;
  const credentialRedactions = findings.filter(
    ({ threatCategory, policyAction }) =>
      threatCategory === "credentialExposure" &&
      (policyAction === "REDACT" || policyAction === "REVIEW_REQUIRED"),
  ).length;
  return {
    findings: findings.slice(0, MAX_FINDINGS),
    threatFindings: (threats.findings.length > MAX_FINDINGS
      ? threats.findings.sort((a, b) => rank(b.severity) - rank(a.severity))
      : threats.findings
    ).slice(0, MAX_FINDINGS),
    threatCount: threats.findings.length,
    threatReview: {
      warned: threats.warned,
      required: threats.required,
      limited: threats.limited,
    },
    ...(eventFinding ? { eventFinding } : {}),
    totals,
    redactedText: output.text,
    risk,
    assessment: assessRisk(risk, findings, threats.findings),
    matchCount: findings.length + threats.findings.length,
    ...(redactedCount ? { redactedCount } : {}),
    ...(credentialRedactions ? { credentialRedactions } : {}),
    ...(eventFinding ? { categoryCounts } : {}),
    ...(retained || output.warned || output.required || output.partial
      ? {
          exportReview: {
            retained,
            warned: output.warned,
            required: output.required,
            partial: output.partial,
          },
        }
      : {}),
  };
}
