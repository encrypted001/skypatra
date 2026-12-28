import { useEffect, useState, type FormEvent } from "react";
import { removeCustomSite, setCustomSite } from "./client";
import { modeSchema, type Preferences } from "./messages";
import { browserStatuses } from "./providers/catalog";
import { normalizeCustomOrigin } from "./providers/custom";
import { pageHealth } from "./providers/protocol";
import { webext } from "./webext";

type Site = NonNullable<Preferences["browser"]["custom"]>[number];

export function CustomProtection({
  preferences,
  update,
}: {
  preferences: Preferences;
  update: (callback: () => Promise<Preferences>) => Promise<void>;
}) {
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [grants, setGrants] = useState<Record<string, boolean>>({});
  const sites = preferences.browser.custom ?? [];

  useEffect(() => {
    let active = true;
    let sequence = 0;
    function refresh() {
      const current = ++sequence;
      void Promise.all(
        (preferences.browser.custom ?? []).map(
          async ({ origin }) =>
            [
              origin,
              await webext.permissions.contains({ origins: [origin + "/*"] }),
            ] as const,
        ),
      )
        .then((rows) => {
          if (active && current === sequence)
            setGrants(Object.fromEntries(rows));
        })
        .catch(() => {
          if (active && current === sequence) setGrants({});
        });
    }
    refresh();
    webext.permissions.onAdded.addListener(refresh);
    webext.permissions.onRemoved.addListener(refresh);
    return () => {
      active = false;
      webext.permissions.onAdded.removeListener(refresh);
      webext.permissions.onRemoved.removeListener(refresh);
    };
  }, [preferences.browser.custom]);

  async function act(work: () => Promise<void>) {
    setNotice("");
    setBusy(true);
    try {
      await work();
    } catch {
      setNotice(
        "The site change could not be applied. Check browser site access.",
      );
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    let origin: string;
    try {
      origin = normalizeCustomOrigin(address);
    } catch {
      setNotice(
        "Enter an exact public HTTPS hostname. Built-in providers already have their own controls.",
      );
      return;
    }
    if (sites.some((site) => site.origin === origin)) {
      setNotice("This website is already listed.");
      return;
    }
    void act(async () => {
      await update(() =>
        setCustomSite({ origin, mode: "balanced", enabled: false }),
      );
      setAddress("");
    });
  }

  function toggle(site: Site) {
    void act(async () => {
      const origins = [site.origin + "/*"];
      if (
        !site.enabled &&
        !grants[site.origin] &&
        !(await webext.permissions.request({ origins }))
      ) {
        setNotice("Website access was declined.");
        return;
      }
      await update(() => setCustomSite({ ...site, enabled: !site.enabled }));
    });
  }

  function test(site: Site) {
    void act(async () => {
      if (
        !preferences.browser.automatic ||
        !preferences.browser.universal ||
        !site.enabled
      ) {
        setNotice(
          "Enable automatic inspection, Universal Protection, and this website before testing.",
        );
        return;
      }
      const match = site.origin + "/*";
      if (!(await webext.permissions.contains({ origins: [match] }))) {
        setNotice("Grant access to this website before testing.");
        return;
      }
      const tabs = await webext.tabs.query({ url: match });
      for (const { id } of tabs.slice(0, 8)) {
        if (id === undefined) continue;
        const response = await webext.tabs
          .sendMessage(id, { type: "browser.health" }, { frameId: 0 })
          .catch(() => undefined);
        const result = pageHealth.safeParse(response);
        if (result.success && result.data.status !== "disabled") {
          setNotice(
            browserStatuses[result.data.status] +
              (result.data.status === "active"
                ? ". A supported composer and Send control were found."
                : ". Use manual inspection when automatic coverage is unavailable."),
          );
          return;
        }
      }
      setNotice(
        "Open or reload the authorized website and try again. Use manual inspection if its composer remains unavailable.",
      );
    });
  }

  return (
    <section className="stack" aria-label="Custom website protection">
      <h3>Custom websites</h3>
      <p>
        Universal Protection requires a labeled message editor and a clear Send
        control. Ambiguous and account forms require manual inspection.
      </p>
      <form className="button-row" onSubmit={add}>
        <label className="policy-control">
          Website hostname
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="chat.example.com"
            maxLength={262}
            required
          />
        </label>
        <button
          className="button secondary"
          disabled={busy || sites.length >= 20}
        >
          Add website
        </button>
      </form>
      <ul className="findings">
        {sites.map((site) => (
          <li key={site.origin} className="stack">
            <strong>{site.origin}</strong>
            <small>
              {site.enabled ? "Enabled in settings" : "Disabled"} · Experimental
              adapter
            </small>
            <label className="policy-control">
              Website protection mode
              <select
                value={site.mode}
                disabled={busy}
                onChange={(event) => {
                  const mode = modeSchema.parse(event.target.value);
                  void act(() =>
                    update(() => setCustomSite({ ...site, mode })),
                  );
                }}
              >
                <option value="monitor">Monitor</option>
                <option value="balanced">Balanced</option>
                <option value="strict">Strict</option>
              </select>
            </label>
            <div className="button-row">
              <button
                type="button"
                className="button secondary"
                disabled={
                  busy || (!site.enabled && grants[site.origin] === undefined)
                }
                onClick={() => toggle(site)}
              >
                {site.enabled
                  ? "Disable custom website"
                  : "Grant access and enable website"}
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => test(site)}
              >
                Test website compatibility
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  void act(() =>
                    update(() =>
                      setCustomSite({
                        ...site,
                        enabled: false,
                        mode: "balanced",
                      }),
                    ),
                  )
                }
              >
                Reset website settings
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  void act(() => update(() => removeCustomSite(site.origin)))
                }
              >
                Remove website and revoke access
              </button>
            </div>
          </li>
        ))}
      </ul>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
