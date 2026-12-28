import { webext } from "./webext";
import { database, type SiteMessage } from "./siteDatabase";
import type { Category, RuleId } from "../../security/categories";
import type { Severity } from "../../security/contracts";
import type { ProviderId } from "./providers/catalog";
import { backendReplySchema } from "./backend/contracts";
import { z } from "zod";
import {
  auditEventSchema,
  okSchema,
  preferencesSchema,
  settingsFileSchema,
  type SettingsFile,
  type AuditSummary,
  type Message,
} from "./messages";

export const saveSetting = (
  message: Extract<
    Message,
    {
      type:
        | "preferences.mode"
        | "preferences.indicators"
        | "preferences.retention"
        | "rules.install"
        | "rules.rollback"
        | "rules.remote"
        | "preferences.reset"
        | "ui.theme";
    }
  >,
) => send(message, preferencesSchema);

const auditListSchema = z.array(auditEventSchema).max(200);

export const setUiSetting = (
  key:
    | "onboardingComplete"
    | "detailedAlerts"
    | "securityNotifications"
    | "serviceNotifications",
  enabled: boolean,
) => send({ type: "ui.setting", key, enabled }, preferencesSchema);

export const setBackendEndpoint = (endpoint: string | null) =>
  send({ type: "backend.set", endpoint }, preferencesSchema);

export const checkBackend = () =>
  send({ type: "backend.check" }, backendReplySchema);

async function send<T>(
  message: Message | SiteMessage,
  schema: z.ZodType<T>,
): Promise<T> {
  const response: unknown = await webext.runtime.sendMessage(message);
  return schema.parse(response);
}

export const readPreferences = () =>
  send({ type: "preferences.get" }, preferencesSchema);
export const siteCommand = (message: SiteMessage) => send(message, database);
export const setAuditEnabled = (enabled: boolean) =>
  send({ type: "preferences.audit", enabled }, preferencesSchema);
export const setCategory = (
  category: Extract<Message, { type: "preferences.category" }>["category"],
  enabled: boolean,
) =>
  send({ type: "preferences.category", category, enabled }, preferencesSchema);
export const auditInspection = (summary: AuditSummary) =>
  send({ type: "audit.record", summary }, okSchema);
export const loadAudit = () => send({ type: "audit.list" }, auditListSchema);
export const eraseAudit = () => send({ type: "audit.clear" }, okSchema);

export const setInputLimit = (limit: number) =>
  send({ type: "preferences.limit", limit }, preferencesSchema);
export const excludeRule = (ruleId: RuleId, excluded: boolean) =>
  send({ type: "preferences.exclude", ruleId, excluded }, preferencesSchema);
export const setSeverity = (
  category: Category,
  severity: Severity | "default",
) =>
  send({ type: "preferences.severity", category, severity }, preferencesSchema);

export const changeProtection = (
  change: import("./messages").ProtectionChange,
) => send({ type: "preferences.protection", change }, preferencesSchema);

export const setBrowserSetting = (
  key: Extract<Message, { type: "browser.setting" }>["key"],
  enabled: boolean,
) => send({ type: "browser.setting", key, enabled }, preferencesSchema);

export const setBrowserSite = (provider: ProviderId, enabled: boolean) =>
  send({ type: "browser.site", provider, enabled }, preferencesSchema);

export const setCustomSite = (
  site: Extract<Message, { type: "browser.custom.save" }>["site"],
) => send({ type: "browser.custom.save", site }, preferencesSchema);

export const removeCustomSite = (origin: string) =>
  send({ type: "browser.custom.remove", origin }, preferencesSchema);

export const exportSettings = () =>
  send({ type: "preferences.export" }, settingsFileSchema);

export const importSettings = (settings: SettingsFile) =>
  send({ type: "preferences.import", settings }, preferencesSchema);
