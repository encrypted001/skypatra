import { browserName, webext } from "./webext";
import { CustomProtection } from "./CustomProtection";
import { useEffect, useState } from "react";
import {
  saveSetting,
  setBrowserSetting,
  setBrowserSite,
  loadAudit,
} from "./client";
import { modeSchema, type AuditEvent, type Preferences } from "./messages";
import {
  browserStatuses,
  providerFor,
  providerName,
  providerIds,
  providers,
  resolveWebsite,
  type ProviderId,
  type WebsiteProvider,
} from "./providers/catalog";
import { pageHealth } from "./providers/protocol";

type Status = keyof typeof browserStatuses;
type SiteState = { granted: boolean; status: Status; enter?: boolean };
const toggles = [
  ["automatic", "Automatic website inspection"],
  ["secrets", "Secret detection"],
  ["personal", "Personal and financial data protection"],
  ["prompts", "Prompt inspection"],
  ["paste", "Warn after pasting in supported composers"],
  ["universal", "Universal Protection for authorized custom websites"],
] as const;

async function health(tabId: number | undefined) {
  if (tabId === undefined) return;
  try {
    const response: unknown = await webext.tabs.sendMessage(
      tabId,
      { type: "browser.health" },
      { frameId: 0 },
    );
    const parsed = pageHealth.safeParse(response);
    if (parsed.success) return parsed.data;
  } catch {
    // A page without an authorized content script stays unavailable.
  }
}

async function siteState(
  provider: ProviderId,
  settings: Preferences["browser"],
  active?: chrome.tabs.Tab,
): Promise<SiteState> {
  const granted = await webext.permissions.contains({
    origins: [providers[provider].match],
  });
  if (!granted) return { granted, status: "permission" };
  if (
    !settings.automatic ||
    !settings.sites.includes(provider) ||
    !(settings.secrets || settings.personal || settings.prompts)
  )
    return { granted, status: "disabled" };
  const tabs = active
    ? [active]
    : await webext.tabs.query({ url: providers[provider].match });
  const states = await Promise.all(
    tabs.slice(0, 8).map(({ id }) => health(id)),
  );
  const state =
    states.find((value) => value?.status === "active") ??
    states.find((value) => value?.status === "warning") ??
    states.find((value) => value?.status === "disabled") ??
    states.find((value) => value?.status === "unsupported");
  return {
    granted,
    status: state?.status ?? "unavailable",
    enter: state?.enter,
  };
}

function stats(events: readonly AuditEvent[], provider?: ProviderId) {
  return events.reduce(
    (previous, { summary }) => {
      if (
        !summary.browser ||
        (provider && summary.browser.provider !== provider)
      )
        return previous;
      previous.scans++;
      if (summary.matchCount) previous.warnings++;
      previous.redacted += summary.browser.redactedCount;
      if (summary.browser.userCanceled) previous.canceled++;
      return previous;
    },
    { scans: 0, warnings: 0, redacted: 0, canceled: 0 },
  );
}

export function BrowserProtection({
  preferences,
  compact = false,
  history,
  update,
}: {
  preferences: Preferences;
  compact?: boolean;
  history?: AuditEvent[];
  update: (task: () => Promise<Preferences>) => Promise<void>;
}) {
  const settings = preferences.browser;
  const [sites, setSites] = useState<Partial<Record<ProviderId, SiteState>>>(
    {},
  );
  const [current, setCurrent] = useState<{
    id: WebsiteProvider;
    state: SiteState;
    mode?: Preferences["mode"];
  } | null>();
  const [savedEvents, setEvents] = useState<AuditEvent[]>();
  const events = compact ? history : savedEvents;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [browser, setBrowser] = useState(() =>
    browserName(navigator.userAgent),
  );
  useEffect(() => {
    const brave = (
      navigator as Navigator & { brave?: { isBrave(): Promise<boolean> } }
    ).brave;
    void brave
      ?.isBrave()
      .then((found) => {
        if (found) setBrowser("Brave");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    let sequence = 0;
    function reload() {
      const operation = ++sequence;
      async function run() {
        if (compact) {
          const [tab] = await webext.tabs.query({
            active: true,
            currentWindow: true,
          });
          const site = providerFor(tab?.url);
          const customOrigin = resolveWebsite(tab?.url);
          const custom = settings.custom?.find(
            ({ origin }) => origin === customOrigin?.origin,
          );
          if (!site && custom && customOrigin) {
            const granted = await webext.permissions.contains({
              origins: [customOrigin.match],
            });
            const enabled =
              settings.automatic && settings.universal && custom.enabled;
            const result =
              granted && enabled ? await health(tab?.id) : undefined;
            const status = !customOrigin.supportedPage
              ? "unsupported"
              : !granted
                ? "permission"
                : !enabled
                  ? "disabled"
                  : (result?.status ?? "unavailable");
            if (active && operation === sequence)
              setCurrent({
                id: "custom",
                mode: custom.mode,
                state: { granted, status, enter: result?.enter },
              });
            return;
          }
          const state =
            site && tab
              ? site.supportedPage
                ? await siteState(site.id, settings, tab)
                : {
                    granted: await webext.permissions.contains({
                      origins: [providers[site.id].match],
                    }),
                    status: "unsupported" as const,
                  }
              : undefined;
          if (active && operation === sequence)
            setCurrent(site && state ? { id: site.id, state } : null);
        } else {
          const entries = await Promise.all(
            providerIds.map(
              async (id) => [id, await siteState(id, settings)] as const,
            ),
          );
          if (active && operation === sequence)
            setSites(Object.fromEntries(entries));
        }
        if (compact || operation !== sequence || !active) return;
        const saved = await loadAudit();
        if (active && operation === sequence) setEvents(saved);
      }
      void run().catch(() => {
        if (active && operation === sequence) {
          setCurrent(undefined);
          setSites({});
          setEvents(undefined);
        }
      });
    }
    reload();
    const onTabChange: Parameters<
      typeof webext.tabs.onUpdated.addListener
    >[0] = (_id, change, tab) => {
      if (tab.active && (change.url || change.status === "complete")) reload();
    };
    webext.permissions.onAdded.addListener(reload);
    webext.permissions.onRemoved.addListener(reload);
    if (compact) {
      webext.tabs.onActivated.addListener(reload);
      webext.tabs.onUpdated.addListener(onTabChange);
    }
    return () => {
      active = false;
      webext.permissions.onAdded.removeListener(reload);
      webext.permissions.onRemoved.removeListener(reload);
      if (compact) {
        webext.tabs.onActivated.removeListener(reload);
        webext.tabs.onUpdated.removeListener(onTabChange);
      }
    };
  }, [compact, settings, refresh, preferences.mode, preferences.retentionDays]);

  async function manageSite(
    provider: ProviderId,
    action: "enable" | "disable" | "revoke",
    granted: boolean,
  ) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const origins = [providers[provider].match];
      if (
        action === "enable" &&
        !granted &&
        !(await webext.permissions.request({ origins }))
      ) {
        setError("The browser did not grant access to this website.");
        return;
      }
      if (
        action === "revoke" &&
        !(await webext.permissions.remove({ origins }))
      ) {
        setError(
          "The browser could not revoke access. Check the extension’s site access settings.",
        );
      }
      await update(() => setBrowserSite(provider, action === "enable"));
    } catch {
      setError("The website setting could not be updated.");
    } finally {
      setBusy(false);
      setRefresh((value) => value + 1);
    }
  }

  async function toggle(key: (typeof toggles)[number][0], enabled: boolean) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await update(() => setBrowserSetting(key, enabled));
    } catch {
      setError("The website setting could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  function providerControls(provider: ProviderId, state: SiteState) {
    return (
      <div className="button-row">
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={() =>
            void manageSite(
              provider,
              settings.sites.includes(provider) && state.granted
                ? "disable"
                : "enable",
              state.granted,
            )
          }
        >
          {settings.sites.includes(provider) && state.granted
            ? "Disable site"
            : state.granted
              ? "Enable site"
              : "Grant access and enable"}
        </button>
        {state.granted && (
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => void manageSite(provider, "revoke", true)}
          >
            Revoke access
          </button>
        )}
      </div>
    );
  }

  const totals = events && stats(events);
  const recent = events
    ?.filter(({ summary }) => summary.browser)
    .slice(0, compact ? 2 : 4);
  return (
    <section className="card stack" aria-label="AI website protection">
      <div className="section-top">
        <div>
          <h2>{compact ? "Website protection" : "AI website protection"}</h2>
          {compact ? (
            <p role="status">
              {current
                ? `${providerName(current.id)} · ${browserStatuses[current.state.status]}`
                : current === null
                  ? browserStatuses.unsupported
                  : "Site status unavailable"}
            </p>
          ) : (
            <p>
              Built-in adapters passed offline Chromium fixtures on 27 Dec 2026.
              Reload authorized tabs after enabling protection.
            </p>
          )}
        </div>
        <button
          className="button secondary"
          type="button"
          onClick={() => setRefresh((value) => value + 1)}
        >
          Refresh status
        </button>
      </div>
      {!compact && webext.runtime?.id && (
        <p>
          {browser} · Extension {webext.runtime.getManifest().version} · Rules{" "}
          {preferences.policy.ruleset.version}
          {preferences.backend.last &&
            ` · Service rules ${preferences.backend.last.ruleset}`}
        </p>
      )}
      <label className="policy-control">
        Protection mode
        <select
          disabled={busy}
          value={preferences.mode}
          onChange={(event) => {
            const mode = modeSchema.parse(event.target.value);
            void update(() => saveSetting({ type: "preferences.mode", mode }));
          }}
        >
          <option value="monitor">Monitor</option>
          <option value="balanced">Balanced</option>
          <option value="strict">Strict</option>
        </select>
      </label>
      <p>
        {preferences.mode === "monitor"
          ? "Warnings appear without pausing sends."
          : preferences.mode === "strict"
            ? "High and critical risks require confirmation or remediation."
            : "Review warnings and apply suggested redactions before sending."}
      </p>
      <div className="policy-settings-grid">
        {toggles.map(([key, label]) => (
          <label className="policy-checkbox" key={key}>
            <input
              type="checkbox"
              checked={!!settings[key]}
              disabled={busy}
              onChange={({ target }) => void toggle(key, target.checked)}
            />
            {label}
          </label>
        ))}
      </div>
      {compact && current && (
        <div className="stack">
          <p>
            {current.state.status === "active"
              ? `Preview coverage: Send button${current.state.enter ? " and advertised Enter-to-send" : ""}.`
              : current.state.status === "warning"
                ? "Use manual inspection for this composer."
                : "Manage access here, then reload the provider tab."}
          </p>
          {current.id === "custom" && (
            <p>
              Website mode {current.mode}. Manage this site in the dashboard.
            </p>
          )}
          {current.id !== "custom" &&
            current.state.status !== "unsupported" &&
            providerControls(current.id, current.state)}
        </div>
      )}
      {!compact && (
        <p>
          Active integrations in open tabs{" "}
          {
            Object.values(sites).filter((site) => site.status === "active")
              .length
          }
        </p>
      )}
      {!compact && (
        <ul className="findings">
          {providerIds.map((id) => {
            const state = sites[id];
            const recorded = events && stats(events, id);
            return (
              <li key={id}>
                <div className="section-top">
                  <strong>{providers[id].name}</strong>
                  <span className="chip">
                    {state
                      ? browserStatuses[state.status]
                      : "Status unavailable"}
                  </span>
                </div>
                <small>
                  {providers[id].origin} ·{" "}
                  {state?.granted ? "Access granted" : "Optional access"}
                </small>
                <p>
                  {providerIds.indexOf(id) < 5
                    ? "Preview adapter."
                    : "Experimental adapter · Live composer verification pending."}
                  Recognized top-level chat only. Use manual inspection for
                  unsupported layouts.
                </p>
                {recorded && (
                  <p>
                    {recorded.scans} inspections · {recorded.warnings} with
                    findings · {recorded.redacted} redacted items ·{" "}
                    {recorded.canceled} user cancellations
                  </p>
                )}
                {state && providerControls(id, state)}
              </li>
            );
          })}
        </ul>
      )}
      {!compact && (
        <CustomProtection preferences={preferences} update={update} />
      )}
      {compact && totals && (
        <p>
          {totals.scans} recorded website inspections · {totals.warnings} with
          findings · {totals.canceled} user cancellations
        </p>
      )}
      {recent?.length ? (
        <div>
          <strong>Recent website security events</strong>
          <ul>
            {recent.map(({ id, timestamp, summary }) => (
              <li key={id}>
                {providerName(summary.browser!.provider)} · {summary.risk} risk
                · {summary.matchCount} findings ·{" "}
                {new Date(timestamp).toLocaleString()}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p>
          {events
            ? "No saved website security events."
            : "Local event statistics are unavailable."}
        </p>
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
