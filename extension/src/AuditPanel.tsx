import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { eraseAudit } from "./client";
import {
  auditProvider,
  emptyFilters,
  filterEvents,
  risks,
  type AuditFilters,
} from "./auditModel";
import { auditProviderIds, providerName } from "./providers/catalog";
import { threatLabels } from "../../security/threats/catalog";
import { RiskBadge } from "./ui";
import { useAuditHistory } from "./useAuditHistory";

const size = 12;

export default function AuditPanel({ enabled }: { enabled: boolean }) {
  const [refresh, setRefresh] = useState(0);
  const { events, error } = useAuditHistory(refresh);
  const [filters, setFilters] = useState<AuditFilters>(emptyFilters);
  const [page, setPage] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearNotice, setClearNotice] = useState("");
  const filtered = useMemo(
    () => filterEvents(events ?? [], filters),
    [events, filters],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pageCount - 1);
  const visible = filtered.slice(current * size, (current + 1) * size);

  function change(key: keyof AuditFilters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(0);
  }

  async function clear() {
    setClearing(true);
    setClearNotice("");
    try {
      await eraseAudit();
      setConfirm(false);
      setRefresh((value) => value + 1);
      setClearNotice("Inspection history cleared.");
    } catch {
      setClearNotice("Audit history could not be cleared. Try again.");
    } finally {
      setClearing(false);
    }
  }

  return (
    <section className="card stack">
      <div className="section-top">
        <div>
          <h2>Inspection history</h2>
          <p>
            Local audit history is {enabled ? "on" : "off"}. Prompts and
            credentials stay out of this history.
          </p>
        </div>
        <button
          className="button secondary"
          disabled={!events?.length || clearing}
          onClick={() => setConfirm(true)}
        >
          <Trash2 size={16} /> Clear audit history
        </button>
      </div>
      {confirm && (
        <div
          className="section-top confirmation"
          role="group"
          aria-label="Confirm history deletion"
        >
          <p>Delete all saved inspection summaries?</p>
          <div className="button-row">
            <button
              className="button secondary"
              disabled={clearing}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
            <button
              className="button danger"
              disabled={clearing}
              onClick={() => void clear()}
            >
              {clearing ? "Deleting..." : "Delete history"}
            </button>
          </div>
        </div>
      )}
      {clearNotice && <p role="status">{clearNotice}</p>}
      {error && (
        <div className="notice">
          <p role="alert">Audit history is unavailable.</p>
          <button
            type="button"
            className="button secondary"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Retry loading history
          </button>
        </div>
      )}
      {!!events?.length && (
        <>
          <div className="audit-filters">
            <label>
              Search records
              <input
                type="search"
                maxLength={120}
                value={filters.query}
                onChange={(e) => change("query", e.target.value)}
              />
            </label>
            <label>
              Provider
              <select
                value={filters.provider}
                onChange={(e) => change("provider", e.target.value)}
              >
                <option value="">All providers</option>
                <option value="manual">Manual</option>
                {auditProviderIds.map((id) => (
                  <option value={id} key={id}>
                    {providerName(id)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Overall risk
              <select
                value={filters.severity}
                onChange={(e) => change("severity", e.target.value)}
              >
                <option value="">All severities</option>
                {risks.map((risk) => (
                  <option value={risk} key={risk}>
                    {risk}
                  </option>
                ))}
              </select>
            </label>
            <label>
              From date
              <input
                type="date"
                value={filters.from}
                onChange={(e) => change("from", e.target.value)}
              />
            </label>
            <label>
              Through date
              <input
                type="date"
                min={filters.from || undefined}
                value={filters.through}
                onChange={(e) => change("through", e.target.value)}
              />
            </label>
          </div>
          {visible.length ? (
            <div
              className="table-wrap"
              tabIndex={0}
              aria-label="Scrollable inspection history"
            >
              <table>
                <caption className="sr-only">Local inspection history</caption>
                <thead>
                  <tr>
                    {[
                      "Inspected at",
                      "Provider",
                      "Risk",
                      "Matches",
                      "Detection category",
                      "Finding severity",
                      "Action",
                      "Rule",
                      "Engine time",
                    ].map((title) => (
                      <th scope="col" key={title}>
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((event) => {
                    const { id, timestamp, summary } = event;
                    const { finding } = summary;
                    return (
                      <tr key={id}>
                        <td>
                          <time dateTime={new Date(timestamp).toISOString()}>
                            {new Date(timestamp).toLocaleString()}
                          </time>
                        </td>
                        <td>{auditProvider(event)}</td>
                        <td>
                          <RiskBadge risk={summary.risk} />
                          {summary.score !== undefined && (
                            <span> {summary.score}/100</span>
                          )}
                        </td>
                        <td>{summary.matchCount}</td>
                        <td>
                          {finding ? threatLabels[finding.category] : "—"}
                        </td>
                        <td>{finding?.severity ?? "—"}</td>
                        <td>
                          {finding?.policyAction.replaceAll("_", " ") ?? "—"}
                        </td>
                        <td>
                          <code>{finding?.ruleId ?? "—"}</code>
                          {summary.ruleset && (
                            <small> · {summary.ruleset}</small>
                          )}
                          {finding?.confidence && (
                            <small> · {finding.confidence} confidence</small>
                          )}
                        </td>
                        <td>
                          {summary.durationMs === undefined
                            ? "—"
                            : `${summary.durationMs} ms`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p role="status">No saved events match these filters.</p>
          )}
          <div className="section-top controls">
            <p role="status">
              {filtered.length} of {events.length} saved records · Page{" "}
              {current + 1} of {pageCount}
            </p>
            <div className="button-row">
              <button
                className="button secondary"
                onClick={() => {
                  setFilters(emptyFilters);
                  setPage(0);
                }}
              >
                Reset filters
              </button>
              <button
                className="button secondary"
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                Previous
              </button>
              <button
                className="button secondary"
                disabled={current + 1 >= pageCount}
                onClick={() => setPage(current + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
      {events?.length === 0 && <p>No inspections saved.</p>}
      {!events && !error && <p role="status">Loading history...</p>}
    </section>
  );
}
