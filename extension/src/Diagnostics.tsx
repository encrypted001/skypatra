import { useState } from "react";
import { readPreferences } from "./client";
import type { WorkerResult } from "./inspection.worker";
import type { Preferences } from "./messages";
import { providerIds, providers } from "./providers/catalog";
import { browserName, webext } from "./webext";

async function checkEngine(policy: Preferences["policy"]): Promise<boolean> {
  try {
    const worker = new Worker(
      new URL("./inspection.worker.ts", import.meta.url),
      {
        type: "module",
      },
    );
    return await new Promise((resolve) => {
      function finish(ok: boolean) {
        clearTimeout(timer);
        worker.terminate();
        resolve(ok);
      }
      const timer = setTimeout(() => finish(false), 5000);
      worker.onmessage = ({ data }: MessageEvent<WorkerResult>) =>
        finish(
          data?.ok &&
            data.result.findings.some(({ category }) => category === "email"),
        );
      worker.onerror = () => finish(false);
      worker.onmessageerror = () => finish(false);
      try {
        // A fixed synthetic fixture verifies the same worker used by manual inspection.
        worker.postMessage({
          text: "Contact diagnostics@fixture.example",
          policy: {
            ...policy,
            enabledCategories: ["email"],
            excludedRules: [],
            enabledThreatCategories: [],
          },
        });
      } catch {
        finish(false);
      }
    });
  } catch {
    return false;
  }
}

async function collect() {
  const preferences = await readPreferences().catch(() => undefined);
  const registrations = await webext.scripting
    .getRegisteredContentScripts()
    .catch(() => undefined);
  const ids = registrations && new Set(registrations.map(({ id }) => id));
  const authorized = await Promise.all(
    providerIds.map(async (id) => {
      const access = await webext.permissions
        .contains({ origins: [providers[id].match] })
        .catch(() => undefined);
      return {
        provider: id,
        access:
          access === undefined ? "unknown" : access ? "granted" : "optional",
        adapter: ids
          ? ids.has("aegrix-" + id)
            ? "registered"
            : "inactive"
          : "unknown",
      };
    }),
  );
  const brave = (
    navigator as Navigator & { brave?: { isBrave(): Promise<boolean> } }
  ).brave;
  const isBrave = await brave?.isBrave().catch(() => false);
  const engine = preferences ? await checkEngine(preferences.policy) : false;
  return {
    format: "skypatra-diagnostics",
    reportVersion: 1,
    extensionVersion: webext.runtime.getManifest().version,
    browser: isBrave ? "Brave" : browserName(navigator.userAgent),
    engine: engine ? "self-test-passed" : "unavailable",
    rulesVersion: preferences?.policy.ruleset.version ?? "unknown",
    storage: !preferences
      ? "unavailable"
      : preferences.degraded === "settings"
        ? "defaults"
        : "available",
    backend: preferences?.backend.last
      ? {
          state: "last-check-passed",
          checkedAt: preferences.backend.last.checkedAt,
        }
      : {
          state: preferences?.backend.endpoint
            ? "configured-unchecked"
            : "unconfigured",
        },
    providers: authorized,
    customAdapterCount:
      registrations?.filter(({ id }) => id.startsWith("aegrix-custom-"))
        .length ?? null,
    errors: [
      ...(!preferences ? ["preferences-unavailable"] : []),
      ...(preferences?.degraded ? [preferences.degraded + "-fallback"] : []),
      ...(!engine ? ["worker-self-test-unavailable"] : []),
      ...(!ids ? ["adapter-status-unavailable"] : []),
    ],
  };
}

export default function Diagnostics() {
  const [report, setReport] = useState<Awaited<ReturnType<typeof collect>>>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function run() {
    setBusy(true);
    setReport(undefined);
    setNotice("");
    try {
      setReport(await collect());
    } catch {
      setNotice("Local diagnostics are unavailable.");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!report) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "skypatra-diagnostics.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  return (
    <section className="card stack" aria-label="Local diagnostics">
      <h2>Local diagnostics</h2>
      <p>
        Check this browser, the local engine and registered adapters. Backend
        status reflects the last manual check.
      </p>
      <div className="button-row">
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={() => void run()}
        >
          Run local diagnostics
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={!report || busy}
          onClick={download}
        >
          Export diagnostics
        </button>
      </div>
      {busy && <p role="status">Checking local components…</p>}
      {notice && <p role="alert">{notice}</p>}
      {report && (
        <>
          <dl>
            <dt>Browser and extension</dt>
            <dd>
              {report.browser} · {report.extensionVersion}
            </dd>
            <dt>Inspection engine</dt>
            <dd>
              {report.engine === "self-test-passed"
                ? "Self-test passed"
                : "Unavailable"}
            </dd>
            <dt>Threat intelligence</dt>
            <dd>{report.rulesVersion}</dd>
            <dt>Settings storage</dt>
            <dd>{report.storage}</dd>
            <dt>Backend</dt>
            <dd>{report.backend.state.replaceAll("-", " ")}</dd>
            <dt>Registered custom adapters</dt>
            <dd>{report.customAdapterCount ?? "Unknown"}</dd>
            <dt>Diagnostic errors</dt>
            <dd>{report.errors.join(", ") || "None"}</dd>
          </dl>
          <ul className="findings">
            {report.providers.map(({ provider, access, adapter }) => (
              <li key={provider}>
                {providers[provider].name} · {access} access · {adapter} adapter
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
