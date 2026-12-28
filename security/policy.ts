import { z } from "zod";
import { categories, dataTypes, ruleIds } from "./categories";

export const actions = ["WARN", "REDACT", "REVIEW_REQUIRED", "ALLOW"] as const;
export const strategies = [
  "full",
  "partial",
  "category",
  "consistent",
] as const;
export const confidences = ["high", "moderate", "low"] as const;
export const policySeverities = ["low", "medium", "high", "critical"] as const;
export const MAX_POLICY_RULES = 24;
export const MAX_ENTROPY_TOKEN = 256;

export const entropySettingsSchema = z.strictObject({
  enabled: z.boolean(),
  minLength: z.number().int().min(12).max(64),
  maxLength: z.number().int().min(64).max(MAX_ENTROPY_TOKEN),
  minBits: z.number().min(2.5).max(6),
});
export const defaultEntropy = {
  enabled: true,
  minLength: 20,
  maxLength: 128,
  minBits: 3.7,
};

export const strategySchema = z.enum(strategies);
export const selectors = [
  "category",
  "sensitiveDataType",
  "severity",
  "confidence",
  "ruleId",
] as const;
export const conditionSchema = z
  .strictObject({
    action: z.enum(actions),
    category: z.enum(categories).optional(),
    sensitiveDataType: z.enum(dataTypes).optional(),
    severity: z.enum(policySeverities).optional(),
    confidence: z.enum(confidences).optional(),
    ruleId: z.enum(ruleIds).optional(),
  })
  .refine((rule) => selectors.some((selector) => rule[selector] !== undefined))
  .refine(
    (rule) =>
      rule.action !== "ALLOW" || !!(rule.ruleId && rule.sensitiveDataType),
    {
      message: "ALLOW requires both a rule and a data type.",
    },
  );

export type EntropySettings = z.infer<typeof entropySettingsSchema>;
export type PolicyAction = (typeof actions)[number];
export type Strategy = (typeof strategies)[number];
export type Condition = z.infer<typeof conditionSchema>;
type PolicyMatch = Omit<Condition, "action">;

export function selectAction(
  rules: readonly Condition[],
  match: PolicyMatch,
): PolicyAction {
  let action: PolicyAction = "REDACT";
  let best = 0;
  for (const rule of rules) {
    let specificity = 0;
    for (const selector of selectors) {
      if (rule[selector] === undefined) continue;
      if (rule[selector] !== match[selector]) {
        specificity = 0;
        break;
      }
      specificity++;
    }
    if (specificity > best) {
      action = rule.action;
      best = specificity;
    }
  }
  return action;
}

export const actionStrength: Record<PolicyAction, number> = {
  ALLOW: 0,
  WARN: 1,
  REDACT: 2,
  REVIEW_REQUIRED: 3,
};
