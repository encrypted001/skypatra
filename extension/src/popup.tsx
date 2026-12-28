import { webext } from "./webext";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight } from "lucide-react";
import { BrowserProtection } from "./BrowserProtection";
import { PageCheck } from "./PageCheck";
import InspectionPanel from "./InspectionPanel";
import { categories, categoryDetails } from "../../security/categories";
import { threatLabels } from "../../security/threats/catalog";
import { RiskBadge } from "./ui";
import { changeProtection, loadAudit, readPreferences } from "./client";
import { type AuditEvent, type Preferences } from "./messages";
import "./styles.css";

function Popup() {
  const [preferences, setPreferences] = useState<Preferences>();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [error, setError] = useState(false);
  const [history, setHistory] = useState<AuditEvent[]>();
  const latest = history ? (history[0] ?? null) : undefined;
  const [historyUnavailable, setHistoryUnavailable] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  useEffect(() => {
    document.documentElement.dataset.theme = preferences?.ui.theme ?? "system";
  }, [preferences?.ui.theme]);
  useEffect(() => {
    let active = true;
    void loadAudit().then(
      (events) => {
        if (active) {
          setHistory(events);
          setHistoryUnavailable(false);
        }
      },
      () => {
        if (active) {
          setHistory(undefined);
          setHistoryUnavailable(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [historyVersion]);
  useEffect(() => {
    let active = true;
    void readPreferences().then(
      (value) => {
        if (active) setPreferences(value);
      },
      () => {
        if (active) setError(true);
      },
    );
    const onStorage: Parameters<
      typeof webext.storage.onChanged.addListener
    >[0] = (changes, area) => {
      if (area === "local" && changes.preferences)
        void readPreferences()
          .then((values) => {
            if (active) setPreferences(values);
          })
          .catch(() => {
            if (active) setError(true);
          });
    };
    webext.storage.onChanged.addListener(onStorage);
    return () => {
      active = false;
      webext.storage.onChanged.removeListener(onStorage);
    };
  }, []);

  return (
    <main className="popup-content stack">
      {preferences?.degraded && (
        <p role="alert">
          Protection settings degraded. Review the dashboard for details.
        </p>
      )}
      <div className="section-top controls">
        <div className="popup-brand">
          <img width="29" height="29" src="./icons/32.png" alt="" />
          <div>
            <strong>SkyPatra AI</strong>
            <h1>Quick Inspection</h1>
          </div>
        </div>
        <a
          className="button secondary"
          href="./index.html#overview"
          target="_blank"
          rel="noopener noreferrer"
        >
          Dashboard <ArrowUpRight size={15} />
        </a>
      </div>
      {preferences ? (
        <>
          <PageCheck />
          <BrowserProtection
            preferences={preferences}
            compact
            history={history}
            update={async (task) => {
              setPreferences(await task());
            }}
          />
          <section className="card stack" aria-label="Protection configuration">
            <div>
              <h2>Manual protection</h2>
              <p>Inspect pasted text locally.</p>
            </div>
            <div className="button-row">
              <a href="#inspection-text">Inspect text</a>
              <a
                href="./index.html#settings"
                target="_blank"
                rel="noopener noreferrer"
              >
                Settings
              </a>
            </div>
            {(["prompt", "secret", "data"] as const).map((group) => {
              const enabled =
                group === "prompt"
                  ? preferences.policy.enabledThreatCategories.length > 0
                  : categories.some(
                      (category) =>
                        preferences.policy.enabledCategories.includes(
                          category,
                        ) &&
                        (category !== "ip" &&
                          categoryDetails[category][0] === "technical") ===
                          (group === "secret"),
                    );
              return (
                <label className="policy-checkbox" key={group}>
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={saving}
                    onChange={async (event) => {
                      setSaving(true);
                      setSaveError(false);
                      try {
                        setPreferences(
                          await changeProtection({
                            kind: "group",
                            group,
                            enabled: event.target.checked,
                          }),
                        );
                      } catch {
                        setSaveError(true);
                      } finally {
                        setSaving(false);
                      }
                    }}
                  />
                  {group === "prompt"
                    ? "Prompt inspection"
                    : group === "secret"
                      ? "Secret detection"
                      : "Personal and financial data"}
                </label>
              );
            })}
            {saveError && (
              <p role="alert">Unable to save protection settings.</p>
            )}

            <div>
              <strong>Latest local security event</strong>
              {latest ? (
                <>
                  <p>
                    {new Date(latest.timestamp).toLocaleString()} ·{" "}
                    {latest.summary.matchCount} detected
                  </p>
                  <RiskBadge risk={latest.summary.risk} />
                  {latest.summary.finding && (
                    <p>
                      {threatLabels[latest.summary.finding.category]} ·{" "}
                      {latest.summary.finding.ruleId} ·{" "}
                      {latest.summary.finding.policyAction.replaceAll("_", " ")}
                    </p>
                  )}
                </>
              ) : (
                <p>
                  {historyUnavailable
                    ? "Local history is unavailable."
                    : latest === null
                      ? "No saved security events."
                      : "Loading local history."}
                </p>
              )}
            </div>
          </section>
          <InspectionPanel
            policy={preferences.policy}
            auditEnabled={preferences.auditEnabled}
            onAuditSaved={() => setHistoryVersion((version) => version + 1)}
            compact
          />
        </>
      ) : error ? (
        <p role="alert">
          Local preferences are unavailable. Reopen Skypatra.ai to retry.
        </p>
      ) : (
        <p role="status">Loading local preferences...</p>
      )}
    </main>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Popup />);
