import { z } from "zod";
import {
  indicatorsSchema,
  localUpdateSchema,
  publicKeySchema,
} from "../../security/intelligence";
export const modeSchema = z.enum(["monitor", "balanced", "strict"]);
const retention = z.union([
  z.literal(1),
  z.literal(7),
  z.literal(30),
  z.literal(90),
  z.literal(0),
]);
import { auditProviderIds, providerIds } from "./providers/catalog";
import { customOrigin } from "./providers/custom";
import { extensionOrigin } from "./webext";
import {
  backendEndpointSchema,
  backendStatusSchema,
} from "./backend/contracts";
import {
  promptCategories,
  threatCategories,
  threatRuleIds,
} from "../../security/threats/catalog";
import {
  promptPolicyActions,
  threatConditionSchema,
} from "../../security/threats/policy";
import {
  allowlistSchema,
  categories,
  categorySchema,
  inputLimitSchema,
  ruleIdSchema,
  defaultPolicy,
  MAX_INPUT_LENGTH,
  policySchema,
  severitySchema,
} from "../../security/contracts";

import {
  actions,
  confidences,
  conditionSchema,
  entropySettingsSchema,
  MAX_POLICY_RULES,
  strategySchema,
} from "../../security/policy";

const protectionChangeSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("group"),
    group: z.enum(["prompt", "secret", "data"]),
    enabled: z.boolean(),
  }),
  z.strictObject({ kind: z.literal("strategy"), value: strategySchema }),
  z.strictObject({
    kind: z.literal("entropy"),
    value: entropySettingsSchema.partial(),
  }),
  z.strictObject({ kind: z.literal("add"), value: conditionSchema }),
  z.strictObject({
    kind: z.literal("threat-category"),
    category: z.enum(promptCategories),
    enabled: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("threat-add"),
    value: threatConditionSchema,
  }),
  z.strictObject({
    kind: z.literal("threat-remove"),
    index: z
      .number()
      .int()
      .min(0)
      .max(MAX_POLICY_RULES - 1),
    expected: threatConditionSchema,
  }),
  z.strictObject({
    kind: z.literal("remove"),
    index: z
      .number()
      .int()
      .min(0)
      .max(MAX_POLICY_RULES - 1),
    expected: conditionSchema,
  }),
]);
export type ProtectionChange = z.infer<typeof protectionChangeSchema>;

const customSite = z.strictObject({
  origin: customOrigin,
  enabled: z.boolean(),
  mode: modeSchema,
});

export const themeSchema = z.enum(["system", "dark", "light"]);
export const preferencesSchema = z.strictObject({
  auditEnabled: z.boolean(),
  degraded: z.enum(["settings", "rules"]).optional(),
  signingKey: publicKeySchema.optional(),
  retentionDays: retention.default(0),
  mode: modeSchema.default("balanced"),
  policy: policySchema,
  ui: z
    .strictObject({
      onboardingComplete: z.boolean(),
      detailedAlerts: z.boolean(),
      theme: themeSchema.optional(),
      securityNotifications: z.boolean().optional(),
      serviceNotifications: z.boolean().optional(),
    })
    .default({ onboardingComplete: false, detailedAlerts: true }),
  backend: z
    .strictObject({
      endpoint: backendEndpointSchema.optional(),
      last: backendStatusSchema.optional(),
    })
    .refine(({ endpoint, last }) => !last || !!endpoint)
    .default({}),
  browser: z
    .strictObject({
      automatic: z.boolean(),
      sites: z
        .array(z.enum(providerIds))
        .max(providerIds.length)
        .refine((values) => new Set(values).size === values.length),
      secrets: z.boolean(),
      personal: z.boolean(),
      prompts: z.boolean(),
      paste: z.boolean().optional(),
      universal: z.boolean().optional(),
      custom: z
        .array(customSite)
        .max(20)
        .refine(
          (list) =>
            new Set(list.map(({ origin }) => origin)).size === list.length,
        )
        .optional(),
    })
    .default({
      automatic: false,
      sites: [],
      secrets: true,
      personal: true,
      prompts: true,
    }),
});

const storedPreferencesSchema = preferencesSchema
  .omit({ degraded: true })
  .extend({
    policyVersion: z.union([
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6),
      z.literal(7),
      z.literal(8),
      z.literal(9),
    ]),
  });
const phaseOneCategories = [
  "apiKey",
  "password",
  "accessToken",
  "email",
  "privateKey",
] as const;
const legacyPreferencesSchema = z.strictObject({
  auditEnabled: z.boolean(),
  policy: z.strictObject({
    enabledCategories: z.array(z.enum(phaseOneCategories)).max(5),
  }),
});

export const settingsFileSchema = z.strictObject({
  format: z.literal("skypatra-settings"),
  version: z.literal(1),
  mode: modeSchema,
  ui: preferencesSchema.shape.ui.unwrap(),
  browser: preferencesSchema.shape.browser.unwrap(),
  policy: policySchema.omit({ ruleset: true }),
  localRules: localUpdateSchema.optional(),
});
export type SettingsFile = z.infer<typeof settingsFileSchema>;
export const settingsFileMaxBytes = 128 * 1024;

export function restorePreferences(data: unknown): Preferences {
  const stored = storedPreferencesSchema
    .extend({ updates: z.unknown().optional() })
    .safeParse(data);
  if (stored.success) {
    return {
      auditEnabled: stored.data.auditEnabled,
      signingKey: stored.data.signingKey,
      retentionDays: stored.data.retentionDays,
      mode: stored.data.mode,
      policy: stored.data.policy,
      browser: stored.data.browser,
      ui: stored.data.ui,
      backend: stored.data.backend,
    };
  }
  const legacy = legacyPreferencesSchema.safeParse(data);
  if (!legacy.success)
    return data === undefined
      ? defaultPreferences
      : { ...defaultPreferences, degraded: "settings" };
  const known = new Set<string>(phaseOneCategories);
  const enabled = new Set<string>(legacy.data.policy.enabledCategories);
  return {
    ...defaultPreferences,
    auditEnabled: legacy.data.auditEnabled,
    browser: defaultPreferences.browser,
    ui: defaultPreferences.ui,
    backend: defaultPreferences.backend,
    policy: {
      ...defaultPolicy,
      enabledCategories: categories.filter(
        (category) => !known.has(category) || enabled.has(category),
      ),
    },
  };
}

export const defaultPreferences: Preferences = {
  auditEnabled: false,
  retentionDays: 0,
  mode: "balanced",
  policy: defaultPolicy,
  ui: { onboardingComplete: false, detailedAlerts: true },
  backend: {},
  browser: {
    automatic: false,
    sites: [],
    secrets: true,
    personal: true,
    prompts: true,
  },
};

export const auditSummarySchema = z
  .strictObject({
    ruleset: backendStatusSchema.shape.ruleset.optional(),
    score: z.number().int().min(0).max(100).optional(),
    risk: z.union([severitySchema, z.literal("none")]),
    matchCount: z
      .number()
      .int()
      .min(0)
      .max(MAX_INPUT_LENGTH * 7),
    durationMs: z.number().int().min(0).max(60_000).optional(),
    categoryCounts: z
      .partialRecord(
        z.enum(threatCategories),
        z
          .number()
          .int()
          .min(1)
          .max(MAX_INPUT_LENGTH * 7),
      )
      .optional(),
    browser: z
      .strictObject({
        provider: z.enum(auditProviderIds),
        canceledIntent: z.boolean(),
        userCanceled: z.literal(true).optional(),
        redactedCount: z.number().int().min(0).max(MAX_INPUT_LENGTH),
        credentialRedactions: z
          .number()
          .int()
          .min(0)
          .max(MAX_INPUT_LENGTH)
          .optional(),
      })
      .optional(),
    finding: z
      .union([
        z.strictObject({
          category: z.enum(promptCategories),
          ruleId: z.enum(threatRuleIds),
          severity: severitySchema,
          confidence: z.enum(confidences).optional(),
          policyAction: z.enum(promptPolicyActions),
        }),
        z.strictObject({
          category: z.enum(["sensitiveDataExposure", "credentialExposure"]),
          ruleId: ruleIdSchema,
          severity: severitySchema,
          confidence: z.enum(confidences).optional(),
          policyAction: z.enum(actions),
        }),
      ])
      .optional(),
  })
  .refine(
    ({ risk, matchCount, finding, browser, categoryCounts, score }) =>
      (score === undefined || (score === 0) === (matchCount === 0)) &&
      (!browser?.userCanceled || (browser.canceledIntent && matchCount > 0)) &&
      (risk === "none") === (matchCount === 0) &&
      (!finding || matchCount > 0) &&
      (browser === undefined ||
        (browser.redactedCount <= matchCount &&
          (browser.credentialRedactions ?? 0) <= browser.redactedCount)) &&
      (categoryCounts === undefined ||
        Object.values(categoryCounts).reduce((sum, count) => sum + count, 0) ===
          matchCount),
  );

export const auditEventSchema = z.strictObject({
  id: z.number().int().positive(),
  timestamp: z.number().int().nonnegative().max(8640000000000000),
  summary: auditSummarySchema,
});

export const messageSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("preferences.get") }),
  z.strictObject({ type: z.literal("preferences.export") }),
  z.strictObject({
    type: z.literal("preferences.import"),
    settings: settingsFileSchema,
  }),
  z.strictObject({ type: z.literal("preferences.mode"), mode: modeSchema }),
  z.strictObject({ type: z.literal("preferences.retention"), days: retention }),
  z.strictObject({
    type: z.literal("preferences.indicators"),
    indicators: indicatorsSchema,
  }),
  z.strictObject({
    type: z.literal("rules.install"),
    update: localUpdateSchema,
  }),
  z.strictObject({ type: z.literal("rules.rollback") }),
  z.strictObject({ type: z.literal("rules.remote"), key: publicKeySchema }),
  z.strictObject({ type: z.literal("preferences.reset") }),
  z.strictObject({
    type: z.literal("ui.setting"),
    key: z.enum([
      "onboardingComplete",
      "detailedAlerts",
      "securityNotifications",
      "serviceNotifications",
    ]),
    enabled: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("ui.theme"),
    theme: themeSchema,
  }),
  z.strictObject({
    type: z.literal("backend.set"),
    endpoint: backendEndpointSchema.nullable(),
  }),
  z.strictObject({ type: z.literal("backend.check") }),
  z.strictObject({
    type: z.literal("browser.setting"),
    key: z.enum([
      "automatic",
      "secrets",
      "personal",
      "prompts",
      "paste",
      "universal",
    ]),
    enabled: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("browser.site"),
    provider: z.enum(providerIds),
    enabled: z.boolean(),
  }),
  z.strictObject({ type: z.literal("browser.custom.save"), site: customSite }),
  z.strictObject({
    type: z.literal("browser.custom.remove"),
    origin: customOrigin,
  }),
  z.strictObject({
    type: z.literal("preferences.protection"),
    change: protectionChangeSchema,
  }),
  z.strictObject({
    type: z.literal("preferences.audit"),
    enabled: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("preferences.category"),
    category: categorySchema,
    enabled: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("preferences.limit"),
    limit: inputLimitSchema,
  }),
  z.strictObject({
    type: z.literal("preferences.exclude"),
    ruleId: ruleIdSchema,
    excluded: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("preferences.severity"),
    category: categorySchema,
    severity: z.union([severitySchema, z.literal("default")]),
  }),
  z.strictObject({
    type: z.literal("audit.record"),
    summary: auditSummarySchema.refine(({ browser }) => browser === undefined),
  }),
  z.strictObject({ type: z.literal("audit.list") }),
  z.strictObject({ type: z.literal("audit.clear") }),
]);

export const inspectMessageSchema = z.strictObject({
  text: z.string().max(MAX_INPUT_LENGTH),
  policy: policySchema,
  reviewedOccurrences: allowlistSchema.default([]),
});

export const okSchema = z.strictObject({ ok: z.literal(true) });
export type Message = z.infer<typeof messageSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type AuditSummary = z.infer<typeof auditSummarySchema>;
export type AuditEvent = z.infer<typeof auditEventSchema>;

export function isExtensionPageSender(
  sender: { id?: string; url?: string; origin?: string; frameId?: number },
  id: string,
  urls: readonly string[],
) {
  return (
    sender.id === id &&
    urls.some(
      (url) =>
        sender.url?.split("#", 1)[0] === url &&
        (sender.origin === undefined || sender.origin === extensionOrigin(url)),
    ) &&
    (sender.frameId === undefined || sender.frameId === 0)
  );
}
