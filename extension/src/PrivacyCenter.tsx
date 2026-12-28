import { webext } from "./webext";
import { useState } from "react";
import { eraseAudit, loadAudit, saveSetting } from "./client";
import { BrowserProtection } from "./BrowserProtection";
import { Backend } from "./Setup";
import type { Preferences } from "./messages";

export function PrivacyCenter({
  preferences,
  update,
  saving,
}: {
  preferences: Preferences;
  update: (task: () => Promise<Preferences>) => Promise<void>;
  saving: boolean;
}) {
  const [confirm, setConfirm] = useState<"reset" | "clear">();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function exportReport() {
    setBusy(true);
    try {
      const events = await loadAudit();
      const report = {
        version: webext.runtime.getManifest().version,
        generatedAt: new Date().toISOString(),
        events,
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(report, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "skypatra-security-report.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setNotice(
        "Requested a local JSON download with " + events.length + " summaries.",
      );
    } catch {
      setNotice("Could not export local history.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    setBusy(true);
    setNotice("");
    try {
      if (confirm === "clear") {
        await eraseAudit();
        setNotice("Security history cleared.");
      } else if (confirm === "reset") {
        await update(async () => {
          const restored = await saveSetting({ type: "preferences.reset" });
          setNotice(
            "Settings reset. Existing history is available in Audit Logs.",
          );
          return restored;
        });
      }
    } catch {
      setNotice("The change could not be completed.");
    } finally {
      setConfirm(undefined);
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <section className="card stack">
        <h2>Local processing</h2>
        <p>
          Inspection runs on this device. Site access is optional. Providers can
          see text entered in their editors. The optional service receives
          metadata and public rule requests.
        </p>
        <p>
          History is {preferences.auditEnabled ? "enabled" : "disabled"}.
          Reports include timestamps, risk, categories and provider names. Save
          them somewhere private.
        </p>
        <div className="button-row">
          <a className="button secondary" href="#privacy-policy">
            Privacy policy
          </a>
          <a className="button secondary" href="#audit">
            Audit Logs
          </a>
          <a className="button secondary" href="#settings">
            History and rule settings
          </a>
        </div>
        <label className="policy-control">
          History retention
          <select
            disabled={busy || saving}
            value={preferences.retentionDays}
            onChange={(event) => {
              const days = Number(
                event.target.value,
              ) as Preferences["retentionDays"];
              void update(() =>
                saveSetting({ type: "preferences.retention", days }),
              );
            }}
          >
            <option value={0}>Latest 200 inspections</option>
            {[1, 7, 30, 90].map((days) => (
              <option key={days} value={days}>
                {days} {days === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
        </label>
        <div className="button-row">
          <button
            className="button secondary"
            disabled={busy || saving}
            onClick={() => void exportReport()}
          >
            Export sanitized report
          </button>
          <button
            className="button secondary"
            disabled={busy || saving}
            onClick={() => setConfirm("clear")}
          >
            Clear security history
          </button>
          <button
            className="button secondary"
            disabled={busy || saving}
            onClick={() => setConfirm("reset")}
          >
            Reset extension settings
          </button>
        </div>
        {confirm && (
          <div
            className="confirmation stack"
            role="group"
            aria-label="Confirm privacy change"
          >
            <p>
              {confirm === "reset"
                ? "Restore defaults, remove imported rules and revoke optional website grants? Saved history will remain."
                : "Permanently delete all local security summaries? Exported files remain on disk."}
            </p>
            <div className="button-row">
              <button
                disabled={busy}
                className="button secondary"
                onClick={() => setConfirm(undefined)}
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="button danger"
                onClick={() => void apply()}
              >
                {confirm === "reset" ? "Confirm reset" : "Delete history"}
              </button>
            </div>
          </div>
        )}
        {notice && <p role="status">{notice}</p>}
      </section>
      <BrowserProtection preferences={preferences} update={update} />
      <section className="card stack">
        <Backend backend={preferences.backend} update={update} />
      </section>
    </div>
  );
}
