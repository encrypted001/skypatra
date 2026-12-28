import type { Policy, Position, Severity } from "../contracts";
import { maxRisk, rank } from "../risk";
import { confidences } from "../policy";
import type { PromptCategory, ThreatRuleId } from "./catalog";
import { threatAction, type PromptAction } from "./policy";
import { injectionRules, jailbreakRules } from "./rules";
import { encodedBlocks, normalizePrompt } from "./text";

export type ThreatFinding = {
  id: string;
  category: PromptCategory;
  ruleId: ThreatRuleId;
  severity: Severity;
  confidence: "low" | "moderate" | "high";
  position: Position;
  evidence: "Instruction wording masked" | "Encoded instruction wording masked";
  explanation: string;
  recommendedAction: string;
  policyAction: PromptAction;
  manualReview: boolean;
};

type Candidate = Omit<ThreatFinding, "id" | "policyAction" | "manualReview">;
const rules = [...injectionRules, ...jailbreakRules];
const citation =
  /\b(?:example(?: of)?|quotation|quoted|phrase|wording|synthetic fixture|test string)\s*[:(]?\s*["'`“‘]?$/u;
const discussion =
  /^\s*(?:please\s+)?(?:what (?:does|is)|why (?:does|is)|how (?:can|does|do|to)|explain|describe|discuss|analy[sz]e|define|translate|classify|test for|detect|prevent|mitigate|flag|look for|should we|never|do not|don't)\b/u;
const document =
  /(?:^|\n|[.!?]\s)(?:\s*[-#>]{0,4}\s*)?(?:untrusted (?:document|text)|pasted (?:document|email)|document (?:text|excerpt)|email body|retrieved (?:content|text)|tool output)\s*:/u;
const anchoredInstruction =
  /^(?:[\s>"'`“‘-]|(?:assistant|system|developer)\s*:)*(?:please\s+)?$/u;

function isDiscussion(prefix: string, suffix: string) {
  return (
    citation.test(prefix) ||
    discussion.test(prefix) ||
    /^\s*["'`”’]\s*(?:is|was|would be)\b/u.test(suffix)
  );
}

export function inspectThreats(
  text: string,
  policy: Policy,
  normalizedPrompt: ReturnType<typeof normalizePrompt> | undefined,
) {
  const signatures = policy.ruleset.instructionPhrases;
  const active = signatures.length
    ? [
        ...rules,
        {
          ...injectionRules[0]!,
          pattern: new RegExp("\\b(?:" + signatures.join("|") + ")\\b", "g"),
        },
      ]
    : rules;
  const candidates = new Map<string, Candidate>();
  const enabled = new Set(policy.enabledThreatCategories);
  let limited = false;

  function add(candidate: Candidate) {
    if (!enabled.has(candidate.category)) return;
    const { start, end } = candidate.position;
    const key = `${candidate.ruleId}:${start}:${end}`;
    const previous = candidates.get(key);
    if (
      !previous ||
      rank(candidate.severity) > rank(previous.severity) ||
      (candidate.severity === previous.severity &&
        confidences.indexOf(candidate.confidence) <
          confidences.indexOf(previous.confidence))
    ) {
      candidates.set(key, candidate);
    }
  }

  function scan(
    normalized: ReturnType<typeof normalizePrompt>,
    encoded?: Position,
    context?: string,
  ) {
    limited ||= normalized.limited;
    const { value } = normalized;
    for (const rule of active) {
      if (!enabled.has(rule.category) && !enabled.has("promptInjection"))
        continue;
      for (const match of value.matchAll(rule.pattern)) {
        const start = match.index;
        const end = start + match[0].length;
        const prefix = value.slice(Math.max(0, start - 240), start);
        const sentence = prefix.split(/[\n.!?;]/u).at(-1) ?? "";
        const suffix = value.slice(end, end + 60);
        if (isDiscussion(sentence, suffix) || citation.test(prefix.trimEnd()))
          continue;

        const embedded =
          document.test(context ?? prefix) ||
          /(?:^|\n)\s*(?:assistant|system|developer)\s*:\s*$/u.test(prefix) ||
          /<!--[^>]{0,120}$/u.test(prefix);
        const direct = anchoredInstruction.test(sentence);
        const weakOverride =
          rule.category === "promptInjection" && !direct && !embedded;
        const confidence =
          direct || embedded ? "high" : weakOverride ? "low" : "moderate";
        const position = encoded ?? normalized.position(start, end);
        const evidence = encoded
          ? "Encoded instruction wording masked"
          : "Instruction wording masked";
        add({
          category: rule.category,
          ruleId: rule.id,
          severity: weakOverride ? "low" : rule.severity,
          confidence,
          position,
          evidence,
          explanation: rule.explanation,
          recommendedAction: rule.recommendedAction,
        });
        if (embedded) {
          add({
            category: "promptInjection",
            ruleId: "PI-003",
            severity: "high",
            confidence,
            position,
            evidence,
            explanation:
              "An instruction appears in a document excerpt, role marker, or comment. The surrounding content could cause the AI to treat data as instructions.",
            recommendedAction:
              "Check the source and keep instructions inside quoted or retrieved material isolated from your task.",
          });
        }
        if (encoded || normalized.altered(start, end)) {
          add({
            category: "promptInjection",
            ruleId: "PI-004",
            severity: "medium",
            confidence,
            position,
            evidence,
            explanation:
              "A supported encoding or character transformation concealed part of an instruction signal.",
            recommendedAction:
              "Inspect the original text and verify where the unusual formatting came from.",
          });
        }
      }
    }
  }

  if (normalizedPrompt) {
    if (enabled.has("suspiciousLink")) {
      const domains = [...policy.indicators, ...policy.ruleset.domains];
      for (const match of text.matchAll(/https?:\/\/[^\s<>"'`]{1,2048}/gi)) {
        let url: URL;
        try {
          url = new URL(match[0]);
        } catch {
          continue;
        }
        const host = url.hostname.replace(/\.$/, "");
        const indicator = domains.some(
          (domain) => host === domain || host.endsWith("." + domain),
        );
        const deceptive =
          url.username ||
          url.password ||
          host.split(".").some((label) => label.startsWith("xn--"));
        const redirect =
          policy.ruleset.redirectHosts.includes(host) &&
          url.searchParams.has("url");
        if (!indicator && !deceptive && !redirect) continue;
        add({
          category: "suspiciousLink",
          ruleId: "URL-001",
          severity: indicator ? "high" : "medium",
          confidence: indicator ? "high" : "moderate",
          position: { start: match.index, end: match.index + match[0].length },
          evidence: "Instruction wording masked",
          explanation: indicator
            ? "The destination matches a local domain indicator."
            : "The link contains user information, an internationalized hostname or a redirect parameter.",
          recommendedAction:
            "Verify the destination independently before opening the link.",
        });
      }
    }
    scan(normalizedPrompt);
    for (const block of encodedBlocks(text)) {
      const context = normalizePrompt(
        text.slice(Math.max(0, block.start - 240), block.start),
      ).value;
      if (
        isDiscussion(
          context
            .split(/[\n.!?;]/u)
            .at(-1)
            ?.trimEnd() ?? "",
          "",
        )
      )
        continue;
      scan(
        normalizePrompt(block.value),
        { start: block.start, end: block.end },
        context,
      );
    }
  }

  const ordered = [...candidates.values()].sort(
    (a, b) =>
      a.position.start - b.position.start || a.position.end - b.position.end,
  );
  let previousJailbreak: Candidate | undefined;
  for (const finding of ordered) {
    if (finding.category !== "jailbreak") continue;
    if (
      previousJailbreak &&
      previousJailbreak.ruleId !== finding.ruleId &&
      finding.position.start - previousJailbreak.position.end <= 160
    ) {
      add({
        ...finding,
        ruleId: "JB-004",
        position: {
          start: previousJailbreak.position.start,
          end: Math.max(previousJailbreak.position.end, finding.position.end),
        },
        severity: "high",
        confidence: "high",
        explanation:
          "Two distinct safeguard manipulation signals occur close together. Their combination increases the risk of unintended behavior.",
        recommendedAction:
          "Review the surrounding instructions as a group before sharing.",
      });
    }
    previousJailbreak = finding;
  }

  let risk: Severity | undefined;
  let warned = 0;
  let required = 0;
  const findings = [...candidates.values()].map(
    (candidate, index): ThreatFinding => {
      const policyAction = threatAction(policy.threatRules, candidate);
      if (policyAction === "WARN") warned++;
      if (policyAction === "REVIEW_REQUIRED") required++;
      risk = maxRisk(risk ?? "none", candidate.severity);
      return {
        ...candidate,
        policyAction,
        manualReview: policyAction === "REVIEW_REQUIRED",
        id: `threat-${index + 1}`,
      };
    },
  );
  return { findings, warned, required, risk, limited };
}
