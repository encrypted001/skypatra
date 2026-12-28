import { webext } from "../webext";
import { inspect } from "../../../security";
import { categoryDetails } from "../../../security/categories";
import { MAX_INPUT_LENGTH } from "../../../security/contracts";
import { rank } from "../../../security/risk";
import { threatLabels } from "../../../security/threats/catalog";
import type { Inspection } from "../../../security/contracts";
import type { Preferences } from "../messages";
import { getPreferences } from "../storage/preferences";
import { markAuditOutcome, recordAudit } from "../storage/audit";
import {
  providerIds,
  providers,
  resolveWebsite,
  type ProviderId,
  type WebsiteProvider,
} from "./catalog";
import { customOrigin } from "./custom";
import { fromContent, type ScanReply } from "./protocol";

const scriptId = (provider: ProviderId) => `aegrix-${provider}`;
export const hasSitePermission = (provider: ProviderId) =>
  webext.permissions.contains({ origins: [providers[provider].match] });

export async function reconcileBrowserScripts() {
  const { browser } = await getPreferences();
  const eligible =
    browser.automatic &&
    (browser.secrets || browser.personal || browser.prompts);
  const wanted = new Map<string, string>();
  for (const provider of providerIds) {
    if (
      eligible &&
      browser.sites.includes(provider) &&
      (await hasSitePermission(provider))
    ) {
      wanted.set(scriptId(provider), providers[provider].match);
    }
  }
  if (eligible && browser.universal) {
    for (const site of browser.custom ?? []) {
      const match = site.origin + "/*";
      if (
        site.enabled &&
        (await webext.permissions.contains({ origins: [match] }))
      ) {
        wanted.set("aegrix-custom-" + site.origin.slice(8), match);
      }
    }
  }
  const registered = new Set(
    (await webext.scripting.getRegisteredContentScripts()).map(({ id }) => id),
  );
  const remove = [...registered].filter(
    (id) => id.startsWith("aegrix-") && !wanted.has(id),
  );
  if (remove.length)
    await webext.scripting.unregisterContentScripts({ ids: remove });
  const add = [...wanted].filter(([id]) => !registered.has(id));
  if (add.length) {
    await webext.scripting.registerContentScripts(
      add.map(([id, match]) => ({
        id,
        matches: [match],
        js: ["browser-protection.js"],
        runAt: "document_start",
        allFrames: false,
        world: "ISOLATED",
        persistAcrossSessions: true,
      })),
    );
  }
}

export async function invalidateBrowserTabs() {
  // Enumerate transient IDs only. A revoked origin may no longer be visible to this worker.
  try {
    const tabs = await webext.tabs.query({});
    for (const { id } of tabs) {
      if (id === undefined || id < 0) continue;
      try {
        void webext.tabs
          .sendMessage(id, { type: "browser.invalidate" }, { frameId: 0 })
          .catch(() => {});
      } catch {
        // Closed and non-scriptable tabs have no active adapter to invalidate.
      }
    }
  } catch {
    // The broker checks current settings on every scan, including after tab enumeration fails.
  }
}

export function authorizedProvider(
  sender: Pick<
    chrome.runtime.MessageSender,
    "id" | "origin" | "url" | "frameId" | "documentId"
  > & { tab?: Pick<chrome.tabs.Tab, "id"> },
  extensionId: string,
) {
  if (
    sender.id !== extensionId ||
    sender.frameId !== 0 ||
    sender.tab?.id === undefined ||
    !sender.documentId
  )
    return;
  const site = resolveWebsite(sender.url);
  if (
    site?.supportedPage &&
    sender.origin === site.origin &&
    (site.id !== "custom" || customOrigin.safeParse(site.origin).success)
  )
    return site.id;
}

function sitePolicy({ browser, policy }: Preferences) {
  return {
    ...policy,
    enabledCategories: policy.enabledCategories.filter((category) =>
      categoryDetails[category][0] === "technical" && category !== "ip"
        ? browser.secrets
        : browser.personal,
    ),
    enabledThreatCategories: browser.prompts
      ? policy.enabledThreatCategories
      : [],
  };
}

const approvedEdits = new Map<
  string,
  {
    provider: WebsiteProvider;
    documentId: string;
    tabId: number;
    eventId: number;
    cancellation: boolean;
    count: number;
    credentialCount: number;
    expires: number;
  }
>();
const auditAttempts = new Map<
  string,
  {
    attempt: string;
    fingerprint: string;
    eventId: number;
    expires: number;
  }
>();
let auditKey: Promise<CryptoKey> | undefined;
const auditEncoder = new TextEncoder();

async function auditFingerprint(text: string) {
  auditKey ??= crypto.subtle.generateKey(
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const key = await auditKey;
  const tag = await crypto.subtle.sign("HMAC", key, auditEncoder.encode(text));
  return Array.from(new Uint8Array(tag), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function clearEditReceipts() {
  approvedEdits.clear();
  auditAttempts.clear();
}

export async function handleBrowserMessage(
  input: unknown,
  sender: chrome.runtime.MessageSender,
  provider: WebsiteProvider,
) {
  const message = fromContent.safeParse(input);
  if (!message.success) return { ok: false };
  const preferences = await getPreferences();
  const scoped = sitePolicy(preferences);
  const site = resolveWebsite(sender.url);
  if (!site || site.id !== provider) return { ok: false };
  const custom = preferences.browser.custom?.find(
    ({ origin }) => site.origin === origin,
  );
  const modeSetting =
    provider === "custom" ? (custom?.mode ?? "balanced") : preferences.mode;
  const hasPermission = () =>
    webext.permissions.contains({ origins: [site.match] });
  const enabled =
    preferences.browser.automatic &&
    (provider === "custom"
      ? preferences.browser.universal && custom?.enabled
      : preferences.browser.sites.includes(provider)) &&
    !!(
      scoped.enabledCategories.length || scoped.enabledThreatCategories.length
    ) &&
    (await hasPermission());
  if (message.data.type === "browser.config")
    return {
      enabled: !!enabled,
      limit: scoped.maxInputLength,
      monitor: modeSetting === "monitor",
      paste: !!preferences.browser.paste,
    };
  if (!enabled) return { ok: false };
  if (
    message.data.type === "browser.scan" &&
    message.data.preview &&
    !preferences.browser.paste
  )
    return { ok: false };

  if (
    message.data.type === "browser.redacted" ||
    message.data.type === "browser.canceled"
  ) {
    const proof = approvedEdits.get(message.data.token);
    if (
      !proof ||
      proof.cancellation !== (message.data.type === "browser.canceled") ||
      proof.provider !== provider ||
      proof.documentId !== sender.documentId ||
      proof.tabId !== sender.tab?.id ||
      proof.expires < Date.now() ||
      !preferences.auditEnabled
    )
      return { ok: false };
    approvedEdits.delete(message.data.token);
    await markAuditOutcome(
      proof.eventId,
      provider,
      proof.count,
      proof.credentialCount,
      proof.cancellation,
    );
    return { ok: true };
  }

  const text = message.data.text;
  if (!text.trim() || text.length > scoped.maxInputLength) return { ok: false };
  const start = performance.now();
  const result = inspect(text, scoped);
  const durationMs = Math.round(performance.now() - start);
  if (!(await hasPermission())) return { ok: false };
  const count = result.redactedCount ?? 0;
  const cards = [
    ...result.threatFindings.map((finding) => ({
      category: threatLabels[finding.category],
      severity: finding.severity,
      rule: finding.ruleId,
      evidence: "[MASKED]" as const,
      explanation: finding.explanation,
      advice: finding.recommendedAction,
    })),
    ...result.findings.map((finding) => ({
      category: threatLabels[finding.threatCategory],
      severity: finding.severity,
      rule: finding.ruleId,
      evidence: finding.maskedEvidence,
      explanation: finding.explanation,
      advice: finding.recommendedAction,
    })),
  ]
    .sort((a, b) => rank(b.severity) - rank(a.severity))
    .slice(
      0,
      modeSetting === "strict" || preferences.ui.detailedAlerts ? 20 : 3,
    );
  const mode = decision(result, modeSetting, text, scoped.maxInputLength);
  const reply: ScanReply = {
    assessment: result.assessment,
    mode,
    count: result.matchCount,
    risk: result.risk,
    cards,
  };
  if (
    !message.data.preview &&
    mode === "redact" &&
    result.redactedText.length <= MAX_INPUT_LENGTH
  )
    reply.replacement = result.redactedText;
  if (preferences.auditEnabled && !message.data.preview) {
    try {
      const attempt = message.data.attempt;
      const scope =
        attempt && sender.documentId && sender.tab?.id !== undefined
          ? `${provider}:${sender.tab.id}:${sender.documentId}`
          : undefined;
      // Correlate one short-lived audit event without saving text or scan results.
      const fingerprint = scope
        ? await auditFingerprint(text).catch(() => undefined)
        : undefined;
      const previous = scope ? auditAttempts.get(scope) : undefined;
      const duplicate =
        previous &&
        fingerprint &&
        previous.attempt === attempt &&
        previous.fingerprint === fingerprint &&
        previous.expires > Date.now();
      const eventId = duplicate
        ? previous.eventId
        : await recordAudit(
            {
              matchCount: result.matchCount,
              risk: result.risk,
              durationMs,
              finding: result.eventFinding,
              categoryCounts: result.categoryCounts,
              score: result.assessment.score,
              ruleset: scoped.ruleset.version,
              browser: {
                provider,
                canceledIntent: modeSetting !== "monitor",
                redactedCount: 0,
                credentialRedactions: 0,
              },
            },
            preferences.retentionDays,
          );
      if (!duplicate && scope && attempt && fingerprint) {
        auditAttempts.delete(scope);
        while (auditAttempts.size >= 128)
          auditAttempts.delete(auditAttempts.keys().next().value!);
        auditAttempts.set(scope, {
          attempt,
          fingerprint,
          eventId,
          expires: Date.now() + 30000,
        });
      }
      if (
        modeSetting !== "monitor" &&
        result.matchCount &&
        sender.documentId &&
        sender.tab?.id !== undefined
      ) {
        const documentId = sender.documentId;
        const tabId = sender.tab.id;
        function receipt(cancellation: boolean) {
          while (approvedEdits.size >= 128)
            approvedEdits.delete(approvedEdits.keys().next().value!);
          const token = crypto.randomUUID();
          approvedEdits.set(token, {
            cancellation,
            provider,
            eventId,
            documentId,
            tabId,
            count,
            credentialCount: result.credentialRedactions ?? 0,
            expires: Date.now() + 120_000,
          });
          return token;
        }
        reply.cancelToken = receipt(true);
        if (reply.replacement !== undefined) reply.token = receipt(false);
      }
    } catch {
      // Inspection remains available when the opt-in log cannot be written.
    }
  }
  return reply;
}

export function decision(
  result: Inspection,
  mode: Preferences["mode"],
  original: string,
  limit: number,
): ScanReply["mode"] {
  if (result.threatReview.limited || result.redactedText.length > limit)
    return "limited";
  if (mode === "monitor") return result.matchCount ? "warn" : "allow";
  if (result.redactedCount && result.redactedText !== original) return "redact";
  if (
    result.threatReview.required ||
    result.exportReview?.required ||
    (mode === "strict" && result.assessment.score > 60) ||
    result.risk === "critical"
  )
    return "review";
  if (
    result.threatReview.warned ||
    result.exportReview?.warned ||
    result.assessment.score > 60
  )
    return "warn";
  return "allow";
}
