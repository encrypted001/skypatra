import type { AuditEvent } from "./messages";
import {
  threatCategories,
  threatLabels,
  type ThreatCategory,
} from "../../security/threats/catalog";
import { providerName, type WebsiteProvider } from "./providers/catalog";
import type { Risk } from "../../security/contracts";

export const risks = ["critical", "high", "medium", "low", "none"] as const;

export function summarize(events: readonly AuditEvent[]) {
  const totals = {
    prompts: events.length,
    warnings: 0,
    sensitive: 0,
    redactions: 0,
    canceled: 0,
    latency: 0,
    timed: 0,
    detailed: 0,
    credentialSamples: 0,
  };
  const byRisk: Record<Risk, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    none: 0,
  };
  const byCategory = new Map<ThreatCategory, number>();
  const byProvider = new Map<
    WebsiteProvider,
    { scans: number; warnings: number; canceled: number; redactions: number }
  >();
  for (const { summary } of events) {
    const { risk, categoryCounts, durationMs, matchCount, browser } = summary;
    byRisk[risk]++;
    if (matchCount) totals.warnings++;
    if (durationMs !== undefined) {
      totals.latency += durationMs;
      totals.timed++;
    }
    if (categoryCounts || matchCount === 0) {
      totals.detailed++;
      totals.sensitive +=
        (categoryCounts?.sensitiveDataExposure ?? 0) +
        (categoryCounts?.credentialExposure ?? 0);
      for (const category of threatCategories) {
        const count = categoryCounts?.[category] ?? 0;
        if (count)
          byCategory.set(category, (byCategory.get(category) ?? 0) + count);
      }
    }
    if (browser) {
      if (browser.userCanceled) totals.canceled++;
      if (browser.credentialRedactions !== undefined) {
        totals.credentialSamples++;
        totals.redactions += browser.credentialRedactions;
      }
      const record = byProvider.get(browser.provider) ?? {
        scans: 0,
        warnings: 0,
        canceled: 0,
        redactions: 0,
      };
      record.scans++;
      if (matchCount) record.warnings++;
      if (browser.userCanceled) record.canceled++;
      record.redactions += browser.redactedCount;
      byProvider.set(browser.provider, record);
    }
  }
  return { totals, byRisk, byCategory, byProvider };
}

export type AuditFilters = {
  query: string;
  provider: string;
  severity: string;
  from: string;
  through: string;
};
export const emptyFilters: AuditFilters = {
  query: "",
  provider: "",
  severity: "",
  from: "",
  through: "",
};

export function auditProvider(event: AuditEvent) {
  return event.summary.browser
    ? providerName(event.summary.browser.provider)
    : "Manual";
}

export function filterEvents(
  events: readonly AuditEvent[],
  filters: AuditFilters,
) {
  const query = filters.query.trim().toLowerCase();
  const earliest = filters.from
    ? new Date(filters.from + "T00:00:00").getTime()
    : -Infinity;
  const through = filters.through
    ? new Date(filters.through + "T00:00:00")
    : undefined;
  if (through) through.setDate(through.getDate() + 1);
  const latest = through?.getTime() ?? Infinity;
  return events.filter((event) => {
    const { summary, timestamp } = event;
    if (timestamp < earliest || timestamp >= latest) return false;
    if (
      filters.provider &&
      (summary.browser?.provider ?? "manual") !== filters.provider
    )
      return false;
    if (filters.severity && summary.risk !== filters.severity) return false;
    if (!query) return true;
    const finding = summary.finding;
    const searchable = [
      auditProvider(event),
      summary.risk,
      finding?.severity,
      finding?.ruleId,
      finding?.policyAction.replaceAll("_", " "),
      finding ? threatLabels[finding.category] : "",
      ...threatCategories
        .filter((category) => summary.categoryCounts?.[category])
        .map((category) => threatLabels[category]),
    ];
    return searchable.some((field) => field?.toLowerCase().includes(query));
  });
}

export function activityDays(events: readonly AuditEvent[], now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Array.from({ length: 7 }, (_, index) => {
    const start = new Date(today);
    start.setDate(start.getDate() - 6 + index);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return {
      label: start.toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
      }),
      count: events.filter(
        ({ timestamp }) =>
          timestamp >= start.getTime() && timestamp < end.getTime(),
      ).length,
    };
  });
}
