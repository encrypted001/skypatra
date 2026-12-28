import { webext } from "./webext";
import { useState } from "react";
import {
  saveSetting,
  checkBackend,
  setBackendEndpoint,
  readPreferences,
} from "./client";
import { backendEndpointSchema } from "./backend/contracts";
import type { Preferences } from "./messages";
import { providers, providerIds } from "./providers/catalog";

export function Setup({ finish }: { finish?: () => void }) {
  return (
    <section className="card stack">
      <h2>Getting started with Skypatra.ai</h2>
      <p>
        Inspect text locally for credentials, personal data and risky
        instructions. Review masked findings and check the redacted output
        before copying.
      </p>
      <p>
        For website protection, open AI Providers and enable automatic
        inspection. Grant access only to the sites you choose so the extension
        can inspect their message editors.
      </p>
      <p>
        {providerIds.map((id) => providers[id].name).join(", ")} support
        selected composer layouts. Check the live status before sending.
      </p>
      <div className="button-row">
        <a href="#providers">AI Providers</a>
        <a href="#inspection">Live Inspection</a>
        {finish && (
          <button className="button secondary" onClick={finish}>
            Done
          </button>
        )}
      </div>
    </section>
  );
}

export function Backend({
  backend,
  update,
}: {
  backend: Preferences["backend"];
  update: (task: () => Promise<Preferences>) => Promise<void>;
}) {
  const [endpoint, setEndpoint] = useState(backend.endpoint ?? "");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function check() {
    const parsed = backendEndpointSchema.safeParse(endpoint);
    if (!parsed.success) {
      setNotice("Enter an HTTPS Render service origin.");
      return;
    }
    setBusy(true);
    setNotice(
      "Checking service. A sleeping Render service can take about a minute to start.",
    );
    try {
      const granted = await webext.permissions.request({
        origins: [parsed.data + "/*"],
      });
      if (!granted) {
        setNotice("Permission required.");
        return;
      }
      const configured = await setBackendEndpoint(parsed.data);
      await update(async () => configured);
      const reply = await checkBackend();
      if (reply.state === "available") await update(readPreferences);
      setNotice(
        reply.state === "available"
          ? "Available"
          : reply.state === "cooldown"
            ? "Wait before checking again."
            : "Service unavailable. If Render is starting, retry in a minute.",
      );
    } catch {
      setNotice(
        "Service unavailable. If Render is starting, retry in a minute.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="stack">
      <h2>Optional metadata service</h2>
      <p>
        Check a Render service for health and ruleset version. Inspection runs
        locally.
      </p>
      <label className="policy-control">
        Service origin
        <input
          type="url"
          disabled={busy}
          value={endpoint}
          onChange={(event) => {
            setEndpoint(event.target.value);
            setNotice("");
          }}
          placeholder="https://example.onrender.com"
        />
      </label>
      <p>Configured service {backend.endpoint ?? "None"}</p>
      {backend.last && (
        <p>
          Last successful check{" "}
          {new Date(backend.last.checkedAt).toLocaleString()} · Ruleset{" "}
          {backend.last.ruleset}
        </p>
      )}
      <div className="button-row">
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => void check()}
        >
          Save and check
        </button>
        <button
          className="button secondary"
          disabled={busy || !backend.endpoint}
          onClick={() =>
            void update(async () => {
              const saved = await setBackendEndpoint(null);
              setEndpoint("");
              setNotice("");
              return saved;
            })
          }
        >
          Disconnect
        </button>
      </div>
      <p role="status">{notice}</p>
    </section>
  );
}

export function Intelligence({
  preferences,
  update,
}: {
  preferences: Preferences;
  update: (task: () => Promise<Preferences>) => Promise<void>;
}) {
  const { policy, backend, signingKey } = preferences;
  const [key, setKey] = useState(signingKey ?? "");
  const [domains, setDomains] = useState(policy.indicators.join("\n"));
  const [digest, setDigest] = useState("");
  const [file, setFile] = useState<File>();
  return (
    <section className="stack">
      <h2>Local threat intelligence</h2>
      <p>Active ruleset {policy.ruleset.version}</p>
      <label className="policy-control">
        Suspicious domains, one per line
        <textarea
          value={domains}
          maxLength={16384}
          onChange={(event) => setDomains(event.target.value)}
        />
      </label>
      <button
        className="button secondary"
        onClick={() =>
          void update(() =>
            saveSetting({
              type: "preferences.indicators",
              indicators: domains
                .split(/\s+/)
                .filter(Boolean)
                .map((domain) => domain.toLowerCase()),
            }),
          )
        }
      >
        Save domains
      </button>
      <details>
        <summary>Check signed rules from the configured service</summary>
        <p>
          Use a trusted publisher’s public P-256 key from an independent source.
          The first verified update pins the key. Reset settings to replace it.
        </p>
        <label className="policy-control">
          Public key in hexadecimal
          <input
            value={signingKey ?? key}
            maxLength={130}
            disabled={!!signingKey}
            onChange={(event) => setKey(event.target.value.toLowerCase())}
          />
        </label>
        <button
          className="button secondary"
          disabled={!backend.endpoint || (signingKey ?? key).length !== 130}
          onClick={() =>
            void update(() =>
              saveSetting({ type: "rules.remote", key: signingKey ?? key }),
            )
          }
        >
          Check signed update
        </button>
      </details>
      <details>
        <summary>Import verified local rules</summary>
        <p>
          Choose a newer JSON ruleset and enter its SHA-256 checksum from a
          trusted source. Only import public security indicators.
        </p>
        <label className="policy-control">
          Ruleset file
          <input
            type="file"
            accept=".json"
            onChange={(event) => setFile(event.target.files?.[0])}
          />
        </label>
        <label className="policy-control">
          SHA-256
          <input
            value={digest}
            maxLength={64}
            onChange={(event) => setDigest(event.target.value)}
          />
        </label>
        <div className="button-row">
          <button
            className="button secondary"
            disabled={!file || file.size > 32768 || digest.length !== 64}
            onClick={() =>
              void update(async () =>
                saveSetting({
                  type: "rules.install",
                  update: {
                    data: await file!.text(),
                    digest: digest.toLowerCase(),
                  },
                }),
              )
            }
          >
            Install rules
          </button>
          <button
            className="button secondary"
            onClick={() =>
              void update(() => saveSetting({ type: "rules.rollback" }))
            }
          >
            Restore previous rules
          </button>
        </div>
      </details>
    </section>
  );
}
