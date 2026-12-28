import { z } from "zod";
import {
  MAX_INPUT_LENGTH,
  inputLimitSchema,
  severitySchema,
} from "../../../security/contracts";

const token = z.uuid();
export const fromContent = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("browser.config") }),
  z.strictObject({
    type: z.literal("browser.scan"),
    text: z.string().min(1).max(MAX_INPUT_LENGTH),
    preview: z.literal(true).optional(),
    attempt: token.optional(),
  }),
  z.strictObject({ type: z.literal("browser.redacted"), token }),
  z.strictObject({ type: z.literal("browser.canceled"), token }),
]);

export const configReply = z.strictObject({
  enabled: z.boolean(),
  monitor: z.boolean(),
  paste: z.boolean(),
  limit: inputLimitSchema,
});
export const scanReply = z.strictObject({
  assessment: z.strictObject({
    score: z.number().int().min(0).max(100),
    band: z.enum(["low", "moderate", "elevated", "high", "critical"]),
    explanation: z.string().max(500),
  }),
  mode: z.enum(["allow", "warn", "review", "redact", "limited"]),
  count: z
    .number()
    .int()
    .min(0)
    .max(MAX_INPUT_LENGTH * 7),
  risk: z.union([severitySchema, z.literal("none")]),
  cards: z
    .array(
      z.strictObject({
        category: z.string().min(1).max(100),
        severity: severitySchema,
        rule: z.string().min(1).max(16),
        evidence: z.literal("[MASKED]"),
        explanation: z.string().max(400),
        advice: z.string().max(400),
      }),
    )
    .max(20),
  replacement: z.string().max(MAX_INPUT_LENGTH).optional(),
  token: token.optional(),
  cancelToken: token.optional(),
});

export const pageHealth = z.strictObject({
  status: z.enum([
    "active",
    "warning",
    "unavailable",
    "unsupported",
    "disabled",
  ]),
  enter: z.boolean(),
});
export type ScanReply = z.infer<typeof scanReply>;
