import { z } from "zod";
import { actionStrength, confidences, policySeverities } from "../policy";
import { promptCategories, threatRuleIds } from "./catalog";
import type { ThreatFinding } from "./inspect";

const promptActions = ["ALLOW", "WARN", "REVIEW_REQUIRED"] as const;
export const threatConditionSchema = z
  .strictObject({
    category: z.enum(promptCategories).optional(),
    severity: z.enum(policySeverities).optional(),
    confidence: z.enum(confidences).optional(),
    ruleId: z.enum(threatRuleIds).optional(),
    action: z.enum(promptActions),
  })
  .refine(
    ({ category, severity, confidence, ruleId }) =>
      !!(category || severity || confidence || ruleId),
  )
  .refine(({ action, ruleId }) => action !== "ALLOW" || !!ruleId, {
    message: "Allow requires a specific threat rule.",
  });

export type ThreatCondition = z.infer<typeof threatConditionSchema>;
export type PromptAction = (typeof promptActions)[number];
export const promptPolicyActions = promptActions;

export function threatAction(
  rules: readonly ThreatCondition[],
  match: Pick<ThreatFinding, "category" | "severity" | "confidence" | "ruleId">,
): PromptAction {
  if (match.severity === "high" || match.severity === "critical")
    return "REVIEW_REQUIRED";
  let selected: PromptAction | undefined;
  for (const { action, category, severity, confidence, ruleId } of rules) {
    if (
      (category && category !== match.category) ||
      (severity && severity !== match.severity) ||
      (confidence && confidence !== match.confidence) ||
      (ruleId && ruleId !== match.ruleId)
    )
      continue;
    if (!selected || actionStrength[action] > actionStrength[selected])
      selected = action;
  }
  return selected ?? "WARN";
}
