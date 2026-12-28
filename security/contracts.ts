import { z } from "zod";
import { indicatorsSchema, packaged, rulesetSchema } from "./intelligence";
import { promptCategories, type ThreatCategory } from "./threats/catalog";
import type { ThreatFinding } from "./threats/inspect";
import { threatConditionSchema } from "./threats/policy";
import {
  categories,
  ruleIds,
  type Category,
  type Domain,
  type RuleId,
  type DataType,
} from "./categories";

import {
  conditionSchema,
  defaultEntropy,
  entropySettingsSchema,
  MAX_POLICY_RULES,
  strategySchema,
  type PolicyAction,
} from "./policy";

export { categories, type Category };
export const MAX_INPUT_LENGTH = 32_768;
export const MIN_INPUT_LENGTH = 1_024;
export const MAX_FINDINGS = 250;
export const MAX_ALLOWLIST = 25;
export const INSPECTION_TIMEOUT_MS = 8_000;
export const severities = ["low", "medium", "high", "critical"] as const;
export const categorySchema = z.enum(categories);
export const severitySchema = z.enum(severities);
export const ruleIdSchema = z.enum(ruleIds);
export const inputLimitSchema = z
  .number()
  .int()
  .min(MIN_INPUT_LENGTH)
  .max(MAX_INPUT_LENGTH);
export const positionSchema = z
  .strictObject({
    start: z
      .number()
      .int()
      .min(0)
      .max(MAX_INPUT_LENGTH - 1),
    end: z.number().int().min(1).max(MAX_INPUT_LENGTH),
  })
  .refine(({ start, end }) => end > start);
export const allowlistSchema = z
  .array(
    z.strictObject({
      category: categorySchema,
      position: positionSchema,
      ruleId: ruleIdSchema.optional(),
    }),
  )
  .max(MAX_ALLOWLIST);

export const policySchema = z.strictObject({
  indicators: indicatorsSchema.default([]),
  ruleset: rulesetSchema.default(packaged),
  enabledCategories: z
    .array(categorySchema)
    .max(categories.length)
    .refine((values) => new Set(values).size === values.length),
  excludedRules: z
    .array(ruleIdSchema)
    .max(ruleIds.length)
    .refine((values) => new Set(values).size === values.length)
    .default([]),
  severityOverrides: z
    .partialRecord(categorySchema, severitySchema)
    .default({}),
  maxInputLength: inputLimitSchema.default(MAX_INPUT_LENGTH),
  strategy: strategySchema.default("full"),
  entropy: entropySettingsSchema.default(defaultEntropy),
  actionRules: z.array(conditionSchema).max(MAX_POLICY_RULES).default([]),
  enabledThreatCategories: z
    .array(z.enum(promptCategories))
    .max(promptCategories.length)
    .refine((values) => new Set(values).size === values.length)
    .default([...promptCategories]),
  threatRules: z.array(threatConditionSchema).max(MAX_POLICY_RULES).default([]),
});
export const defaultPolicy: Policy = {
  indicators: [],
  ruleset: packaged,
  enabledCategories: [...categories],
  excludedRules: [],
  severityOverrides: {},
  maxInputLength: MAX_INPUT_LENGTH,
  strategy: "full",
  entropy: defaultEntropy,
  actionRules: [],
  enabledThreatCategories: [...promptCategories],
  threatRules: [],
};
export const inspectionInputSchema = z.string().max(MAX_INPUT_LENGTH);
export type Position = z.infer<typeof positionSchema>;
export type ReviewedOccurrence = z.infer<typeof allowlistSchema>[number];
export type Severity = z.infer<typeof severitySchema>;
export type Policy = z.infer<typeof policySchema>;
export type Risk = Severity | "none";
export type ValidationStatus =
  "suspected" | "format-validated" | "checksum-validated";
export type Finding = {
  id: string;
  category: Category;
  domain: Domain;
  sensitiveDataType: DataType;
  severity: Severity;
  confidence: "high" | "moderate" | "low";
  maskedEvidence: "[MASKED]";
  ruleId: RuleId;
  explanation: string;
  recommendedAction: string;
  position: Position;
  validationStatus: ValidationStatus;
  signal: "format" | "context" | "unverified";
  ruleVersion?: 1;
  policyAction: PolicyAction;
  threatCategory: Extract<
    ThreatCategory,
    "sensitiveDataExposure" | "credentialExposure"
  >;
  manualReview: boolean;
};
export type InspectionEventFinding =
  | Pick<
      ThreatFinding,
      "category" | "ruleId" | "severity" | "policyAction" | "confidence"
    >
  | (Pick<Finding, "ruleId" | "severity" | "policyAction" | "confidence"> & {
      category: Finding["threatCategory"];
    });
export type InspectionTiming = {
  detectionMs: number;
  redactionMs: number;
  threatMs: number;
};
export type Inspection = {
  findings: Finding[];
  threatFindings: ThreatFinding[];
  threatCount: number;
  threatReview: { warned: number; required: number; limited: boolean };
  eventFinding?: InspectionEventFinding;
  totals: Record<Domain, number>;
  risk: Risk;
  assessment: ReturnType<typeof import("./risk").assessRisk>;
  redactedText: string;
  matchCount: number;
  redactedCount?: number;
  credentialRedactions?: number;
  categoryCounts?: Partial<Record<ThreatCategory, number>>;
  exportReview?: {
    retained: number;
    warned: number;
    required: number;
    partial: number;
  };
};
