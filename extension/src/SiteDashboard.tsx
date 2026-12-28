import { useEffect, useState } from "react";
import { normalizeHost } from "../../security/siteRisk";
import { siteCommand } from "./client";
import { activeEntries, type Database, type SiteMessage } from "./siteDatabase";
import { isFirefox, webext } from "./webext";
import { evidence } from "./pageSignals";

export default function SiteDashboard({ endpoint }: { endpoint?: string }) {
  const canBlock = !isFirefox();
  const [state, setState] = useState<Database>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [host, setHost] = useState("");
  const [signingKey, setSigningKey] = useState("");
  const [permission, setPermission] = useState(false);
  const [count, setCount] = useState<string>();
  const grant: chrome.permissions.Permissions = {
    permissions: ["declarativeNetRequest"],
  };
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void siteCommand({ type: "site.status" }).then(
        (value) => {
          if (alive) setState(value);
        },
        () => setNotice("Local intelligence unavailable."),
      );
      if (!canBlock) return;
      void webext.permissions
        .contains({ permissions: ["declarativeNetRequest"] })
        .then((value) => {
          if (alive) setPermission(value);
        })
        .catch(() => {});
      void webext.tabs
        .query({ active: true, currentWindow: true })
        .then(([tab]) => {
          if (tab?.id !== undefined)
            return webext.action
              .getBadgeText({ tabId: tab.id })
              .then((value) => {
                if (alive) setCount(value);
              });
        })
        .catch(() => {});
    };
    refresh();
    window.addEventListener("focus", refresh);
    webext.permissions.onRemoved.addListener(refresh);
    webext.permissions.onAdded.addListener(refresh);
    return () => {
      alive = false;
      window.removeEventListener("focus", refresh);
      webext.permissions.onRemoved.removeListener(refresh);
      webext.permissions.onAdded.removeListener(refresh);
    };
  }, [canBlock, endpoint]);
  async function run(task: () => Promise<SiteMessage>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const message = await task();
      setState(await siteCommand(message));
      setNotice("Saved on this device.");
    } catch {
      setNotice(
        "Could not apply the change. Check permissions, feed format, timestamps or service availability.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!state)
    return <p role="status">{notice || "Loading local intelligence…"}</p>;
  const { current, threshold, trusted, automatic, blocking, pauseUntil } =
    state;
  const active = activeEntries(state);
  const signedUpdatesReady = Boolean(
    endpoint && state.signing?.endpoint === endpoint,
  );
  const paused = canBlock && pauseUntil > Date.now();
  const settings = (
    change: Partial<
      Pick<Database, "threshold" | "blocking" | "automatic" | "trusted">
    >,
  ) =>
    run(async () => ({
      type: "site.settings",
      threshold,
      blocking,
      automatic,
      trusted,
      ...change,
    }));
  return (
    <div className="stack">
      <section className="card stack">
        <h2>Website protection</h2>
        <p>
          Open the toolbar on a website and choose Check current page for its
          risk score and evidence.
        </p>
        <p>
          {paused
            ? "Paused until " + new Date(pauseUntil).toLocaleTimeString()
            : blocking && permission && active.size
              ? "Navigation blocking enabled"
              : "Manual checks available"}
        </p>
        {canBlock ? (
          <>
            <p>
              The browser shows blocked navigation counts on each tab’s toolbar
              badge.{" "}
              {blocking && permission && count && /^\d+$/.test(count)
                ? "Current tab " + count
                : ""}
            </p>
            <label className="policy-checkbox">
              <input
                type="checkbox"
                disabled={busy}
                checked={blocking && permission}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  void run(async () => {
                    if (enabled && !(await webext.permissions.request(grant)))
                      throw Error("Permission required");
                    return {
                      type: "site.settings",
                      threshold,
                      blocking: enabled,
                      automatic,
                      trusted,
                    };
                  });
                }}
              />
              Block listed domains on navigation
            </label>
            <button
              className="button secondary"
              disabled={busy || !blocking}
              onClick={() =>
                void run(async () => ({ type: "site.pause", paused: !paused }))
              }
            >
              {paused ? "Resume blocking" : "Pause blocking for 15 minutes"}
            </button>
          </>
        ) : (
          <p>Navigation blocking is available in the Chromium builds.</p>
        )}
        <label className="policy-control">
          Warning threshold
          <select
            disabled={busy}
            value={threshold}
            onChange={(event) =>
              void settings({ threshold: Number(event.target.value) })
            }
          >
            {[21, 41, 61, 81].map((value) => (
              <option key={value} value={value}>
                {value}/100
              </option>
            ))}
          </select>
        </label>
        <p>
          Heuristic warnings require two indicators. List matches always appear
          in the report.
        </p>
      </section>
      <section className="card stack">
        <h2>Local threat database</h2>
        <p>
          {current
            ? current.source +
              " · " +
              current.entries.length +
              " entries · " +
              (current.expires > Date.now() ? "Active" : "Stale")
            : "No threat list installed"}
        </p>
        {current && (
          <p>
            Last successful update {new Date(current.received).toLocaleString()}{" "}
            · Expires {new Date(current.expires).toLocaleString()}
          </p>
        )}
        <label className="policy-control">
          Import a trusted JSON list (up to 64 KiB)
          <input
            type="file"
            accept=".json"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file)
                void run(async () => {
                  if (file.size > 65536) throw Error("Oversized file");
                  return {
                    type: "site.import",
                    json: new TextDecoder("utf-8", { fatal: true }).decode(
                      await file.arrayBuffer(),
                    ),
                  };
                });
            }}
          />
        </label>
        <p>
          Automatic updates fetch a signed list daily from your configured
          Render service. Confirm the public key with the operator before saving
          it.
        </p>
        <label className="policy-control">
          Threat list public signing key
          <input
            value={signingKey}
            onChange={(event) => setSigningKey(event.target.value)}
            maxLength={130}
            spellCheck={false}
            autoComplete="off"
            disabled={!endpoint || busy}
          />
        </label>
        <div className="button-row">
          <button
            className="button secondary"
            disabled={
              !endpoint || busy || !/^04[0-9a-f]{128}$/.test(signingKey)
            }
            onClick={() =>
              void run(async () => ({ type: "site.signing", key: signingKey }))
            }
          >
            Save signing key
          </button>
          {signedUpdatesReady && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                void run(async () => ({ type: "site.signing", key: null }))
              }
            >
              Remove signing key
            </button>
          )}
        </div>
        {signedUpdatesReady && <p>Signing key configured for {endpoint}.</p>}
        <label className="policy-checkbox">
          <input
            type="checkbox"
            disabled={busy || !signedUpdatesReady}
            checked={automatic && signedUpdatesReady}
            onChange={(event) =>
              void settings({ automatic: event.target.checked })
            }
          />
          Automatic updates
        </label>
        <button
          className="button secondary"
          disabled={!signedUpdatesReady || busy}
          onClick={() => void run(async () => ({ type: "site.sync" }))}
        >
          Update now
        </button>
        <button
          className="button danger"
          disabled={busy}
          onClick={() => void run(async () => ({ type: "site.clear" }))}
        >
          Clear website data and settings
        </button>
        <p role="status">{notice}</p>
      </section>
      <section className="card stack">
        <h2>Website exceptions</h2>
        <p>
          Exceptions skip blocking and reduce hostname warnings. Other evidence
          remains visible.
        </p>
        <label className="policy-control">
          Exact hostname
          <input
            maxLength={253}
            value={host}
            onChange={(e) => setHost(e.target.value)}
          />
        </label>
        <button
          className="button secondary"
          disabled={busy || !host.trim()}
          onClick={() =>
            void run(async () => ({
              type: "site.settings",
              threshold,
              blocking,
              automatic,
              trusted: [...new Set([...trusted, normalizeHost(host)])],
            }))
          }
        >
          Add exception
        </button>
        {trusted.map((value) => (
          <div className="section-top" key={value}>
            <span>{value}</span>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                void settings({
                  trusted: trusted.filter((item) => item !== value),
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
      </section>
      <section className="card stack">
        <h2>Recent website findings</h2>
        <p>
          Audit history must be enabled for automatic records. False-positive
          reports stay local.
        </p>
        {state.history.map((event, index) => (
          <div key={index}>
            <strong>
              {event.score}/100 · {new Date(event.time).toLocaleString()}{" "}
              {event.feedback && "· Reported false positive"}
            </strong>
            <ul>
              {event.signals.map((key) => (
                <li key={key}>{evidence[key]}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
