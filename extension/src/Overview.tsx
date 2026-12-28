import { useMemo } from "react";
import { riskBand } from "../../security/risk";
import { threatLabels } from "../../security/threats/catalog";
import { activityDays, auditProvider, risks, summarize } from "./auditModel";
import { useAuditHistory } from "./useAuditHistory";
import type { Preferences } from "./messages";

function Chart({ title, rows }: { title: string; rows: [string, number][] }) {
  const maximum = Math.max(1, ...rows.map(([, count]) => count));
  return (
    <section className="card stack">
      <h2>{title}</h2>
      {rows.map(([name, count]) => (
        <div className="chart-row" key={name}>
          <span>{name}</span>
          <meter aria-label={name} max={maximum} value={count} />
          <strong>{count}</strong>
        </div>
      ))}
    </section>
  );
}

export function Overview({ preferences }: { preferences: Preferences }) {
  const { events, error } = useAuditHistory(0);
  const { totals, byRisk, byCategory } = useMemo(
    () => summarize(events ?? []),
    [events],
  );
  const bands = ["low", "moderate", "elevated", "high", "critical"] as const;
  const scored =
    events?.filter((event) => event.summary.score !== undefined) ?? [];
  return (
    <>
      <section className="card section-top">
        <div>
          <h2>Secure Intelligence. Protected Data.</h2>
          <p>
            {preferences.mode} mode · Ruleset{" "}
            {preferences.policy.ruleset.version} ·{" "}
            {preferences.policy.enabledCategories.length} data categories and{" "}
            {preferences.policy.enabledThreatCategories.length} instruction
            categories enabled. Website inspection{" "}
            {preferences.browser.automatic ? "on" : "off"}.
          </p>
        </div>
        <a className="button primary" href="#inspection">
          Open Live Inspection
        </a>
      </section>
      {error ? (
        <p role="alert">History unavailable.</p>
      ) : !events ? (
        <p role="status">Loading activity...</p>
      ) : !events.length ? (
        <p>
          No saved inspections. Enable local history in Settings to record
          activity.
        </p>
      ) : (
        <>
          <div className="metrics">
            {[
              ["Prompts inspected", totals.prompts],
              ["Prompts with potential threats", totals.warnings],
              [
                "Sensitive items",
                totals.detailed ? totals.sensitive : "Unavailable",
              ],
              [
                "Secrets redacted on sites",
                totals.credentialSamples ? totals.redactions : "Unavailable",
              ],
              ["User-cancelled risky submissions", totals.canceled],
              [
                "Mean inspection time",
                totals.timed
                  ? (totals.latency / totals.timed).toFixed(1) + " ms"
                  : "Unavailable",
              ],
            ].map(([name, value]) => (
              <div className="card metric" key={name}>
                <span>{name}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <p>
            Saved history covers up to 200 inspections
            {preferences.retentionDays
              ? " from the last " +
                preferences.retentionDays +
                (preferences.retentionDays === 1 ? " day" : " days")
              : ""}
            . Category details cover {totals.detailed} records. Timing covers{" "}
            {totals.timed}. Secret redactions cover {totals.credentialSamples}{" "}
            website records.
          </p>
          <div className="activity-grid">
            <Chart
              title="Last seven days"
              rows={activityDays(events).map((day) => [day.label, day.count])}
            />
            {scored.length > 0 && (
              <Chart
                title={"Risk scores · " + scored.length + " inspections"}
                rows={bands.map((band) => [
                  band,
                  scored.filter(
                    (event) => riskBand(event.summary.score!) === band,
                  ).length,
                ])}
              />
            )}
            <Chart
              title="Rule severity"
              rows={risks.map((risk) => [risk, byRisk[risk]])}
            />
            {byCategory.size > 0 && (
              <Chart
                title="Findings by category"
                rows={Array.from(byCategory, ([key, count]) => [
                  threatLabels[key],
                  count,
                ])}
              />
            )}
            <section className="card stack">
              <h2>Recent inspections</h2>
              {events.slice(0, 5).map((event) => (
                <p key={event.id}>
                  {auditProvider(event)} · {event.summary.risk} ·{" "}
                  {new Date(event.timestamp).toLocaleString()}
                </p>
              ))}
              <a href="#audit">View audit logs</a>
            </section>
          </div>
        </>
      )}
    </>
  );
}
