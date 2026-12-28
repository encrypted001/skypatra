import { webext } from "./webext";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  ChevronRight,
  CircleHelp,
  Fingerprint,
  Globe2,
  LayoutDashboard,
  List,
  LockKeyhole,
  ScanLine,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  saveSetting,
  readPreferences,
  setAuditEnabled,
  setUiSetting,
} from "./client";
import { themeSchema, type Preferences } from "./messages";
import { Overview } from "./Overview";
import { Intelligence, Setup, Backend } from "./Setup";
import { BrowserProtection } from "./BrowserProtection";
import privacyPolicy from "../../docs/PRIVACY_POLICY.md?raw";

const InspectionPanel = lazy(() => import("./InspectionPanel"));
const AuditPanel = lazy(() => import("./AuditPanel"));
const Diagnostics = lazy(() => import("./Diagnostics"));
const SiteDashboard = lazy(() => import("./SiteDashboard"));
const PolicyPanel = lazy(() =>
  import("./PolicyPanel").then(({ PolicyPanel }) => ({ default: PolicyPanel })),
);
const ThreatSettings = lazy(() =>
  import("./ThreatSettings").then(({ ThreatSettings }) => ({
    default: ThreatSettings,
  })),
);
const SettingsPortability = lazy(() =>
  import("./SettingsPortability").then(({ SettingsPortability }) => ({
    default: SettingsPortability,
  })),
);
const PrivacyCenter = lazy(() =>
  import("./PrivacyCenter").then(({ PrivacyCenter }) => ({
    default: PrivacyCenter,
  })),
);

const navigation = [
  {
    id: "overview",
    name: "Security Overview",
    icon: LayoutDashboard,
    description: "Check text for sensitive data before you share it.",
  },
  {
    id: "inspection",
    name: "Live Inspection",
    icon: ScanLine,
    description:
      "Analyze prompts for instruction risks and sensitive data on this device.",
  },
  {
    id: "protection",
    name: "Data Protection",
    icon: LockKeyhole,
    description:
      "Inspect text for personal information, financial data, and technical credentials.",
  },
  {
    id: "threats",
    name: "AI Threat Protection",
    icon: ShieldCheck,
    description: "Review instruction risks and set response policies.",
  },
  {
    id: "sites",
    name: "Website intelligence",
    icon: Globe2,
    description:
      "Review local website risks, threat lists and navigation protection.",
  },
  {
    id: "providers",
    name: "AI Providers",
    icon: Globe2,
    description: "Manage site permissions and check live adapter status.",
  },
  {
    id: "gateway",
    name: "AI Gateway",
    icon: Globe2,
    description: "Provider connections are planned for a future release.",
  },
  {
    id: "agents",
    name: "Agent Access",
    icon: Fingerprint,
    description: "Agent access management is planned for a future release.",
  },
  {
    id: "policies",
    name: "Security Policies",
    icon: SlidersHorizontal,
    description: "Choose which categories the local inspection engine checks.",
  },
  {
    id: "audit",
    name: "Audit Logs",
    icon: List,
    description: "Review inspection summaries saved on this device.",
  },
  {
    id: "privacy",
    name: "Privacy Center",
    icon: ShieldCheck,
    description: "Manage site access, local history and optional services.",
  },
  {
    id: "settings",
    name: "Settings",
    icon: Settings,
    description: "Manage local inspection history and privacy preferences.",
  },
  {
    id: "diagnostics",
    name: "Diagnostics",
    icon: Activity,
    description: "Check local extension components and export a status report.",
  },
] as const;

type Page = (typeof navigation)[number]["id"] | "privacy-policy";
function getPage(): Page {
  if (location.hash === "#privacy-policy") return "privacy-policy";
  return (
    navigation.find(({ id }) => `#${id}` === location.hash)?.id ?? "overview"
  );
}

function Toggle({
  title,
  detail,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  detail: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
      <input
        type="checkbox"
        aria-label={title}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export default function App() {
  const [page, setPage] = useState(getPage);
  const [preferences, setPreferences] = useState<Preferences>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const current =
    navigation.find(
      ({ id }) => id === (page === "privacy-policy" ? "privacy" : page),
    ) ?? navigation[0];

  useEffect(() => {
    const onHashChange = () => setPage(getPage());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = preferences?.ui.theme ?? "system";
  }, [preferences?.ui.theme]);

  useEffect(() => {
    if (!webext.runtime?.id) {
      setError("Load the production extension to use this dashboard.");
      return;
    }
    let active = true;
    void readPreferences().then(
      (values) => {
        if (active) setPreferences(values);
      },
      () => {
        if (active)
          setError(
            "Local preferences could not be loaded. Reload the dashboard to retry.",
          );
      },
    );
    function onStorage(
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) {
      if (area !== "local" || !changes.preferences) return;
      void readPreferences()
        .then((values) => {
          if (active) setPreferences(values);
        })
        .catch(() => {
          if (active) setError("Local preferences unavailable.");
        });
    }
    webext.storage.onChanged.addListener(onStorage);
    return () => {
      active = false;
      webext.storage.onChanged.removeListener(onStorage);
    };
  }, []);

  async function update(task: () => Promise<Preferences>) {
    setSaving(true);
    setError("");
    try {
      setPreferences(await task());
    } catch {
      setError("Your changes could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  let content: ReactNode;
  if (preferences) {
    switch (page) {
      case "overview":
        content = (
          <div className="stack">
            {!preferences.ui.onboardingComplete && (
              <Setup
                finish={() =>
                  update(() => setUiSetting("onboardingComplete", true))
                }
              />
            )}
            <Overview preferences={preferences} />
            <BrowserProtection preferences={preferences} update={update} />
          </div>
        );
        break;
      case "sites":
        content = <SiteDashboard endpoint={preferences.backend.endpoint} />;
        break;
      case "providers":
        content = (
          <BrowserProtection preferences={preferences} update={update} />
        );
        break;
      case "threats":
        content = (
          <section className="card stack">
            <p>
              Local rules flag prompt injection, jailbreak attempts and
              disclosure requests. Review the evidence before sharing.
              Obfuscated instructions can escape detection.
            </p>
            <ThreatSettings
              policy={preferences.policy}
              saving={saving}
              update={update}
            />
            <a href="#inspection" className="button secondary">
              Test a prompt
            </a>
          </section>
        );
        break;
      case "inspection":
      case "protection":
        content = (
          <div className="stack">
            <Suspense fallback={<p role="status">Loading inspection...</p>}>
              <InspectionPanel
                key={page}
                policy={preferences.policy}
                auditEnabled={preferences.auditEnabled}
              />
            </Suspense>
            <details className="card policy-disclosure">
              <summary>Detection settings</summary>
              <PolicyPanel
                policy={preferences.policy}
                saving={saving}
                update={update}
              />
            </details>
          </div>
        );
        break;
      case "policies":
        content = (
          <section className="card links-panel">
            <h2>Detection settings</h2>
            <PolicyPanel
              policy={preferences.policy}
              saving={saving}
              update={update}
            />
          </section>
        );
        break;
      case "audit":
        content = <AuditPanel enabled={preferences.auditEnabled} />;
        break;
      case "diagnostics":
        content = <Diagnostics />;
        break;
      case "privacy-policy":
        content = (
          <section className="card stack">
            <a href="#privacy">Back to Privacy Center</a>
            <article className="stack">
              {privacyPolicy
                .split("\n")
                .map((line, index) =>
                  line.startsWith("# ") ? (
                    <h2 key={index}>{line.slice(2)}</h2>
                  ) : line.startsWith("## ") ? (
                    <h3 key={index}>{line.slice(3)}</h3>
                  ) : line ? (
                    <p key={index}>{line}</p>
                  ) : null,
                )}
            </article>
          </section>
        );
        break;
      case "privacy":
        content = (
          <PrivacyCenter
            preferences={preferences}
            update={update}
            saving={saving}
          />
        );
        break;
      case "settings":
        content = (
          <section className="card links-panel">
            <h2>Appearance</h2>
            <label className="policy-control">
              Theme
              <select
                value={preferences.ui.theme ?? "system"}
                disabled={saving}
                onChange={(event) => {
                  const theme = themeSchema.parse(event.target.value);
                  void update(() => saveSetting({ type: "ui.theme", theme }));
                }}
              >
                <option value="system">System</option>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </label>
            <h2>Notifications</h2>
            {(["securityNotifications", "serviceNotifications"] as const).map(
              (key) => (
                <Toggle
                  key={key}
                  title={
                    key === "securityNotifications"
                      ? "Website warnings"
                      : "Protection and update notices"
                  }
                  detail={
                    key === "securityNotifications"
                      ? "Receive a private alert for a list match or suspicious website."
                      : "Get notified when automatic inspection changes or a threat list update fails."
                  }
                  checked={!!preferences.ui[key]}
                  disabled={saving}
                  onChange={(enabled) =>
                    void update(async () => {
                      if (
                        enabled &&
                        !(await webext.permissions.request({
                          permissions: ["notifications"],
                        }))
                      )
                        throw Error("Notification permission required");
                      return setUiSetting(key, enabled);
                    })
                  }
                />
              ),
            )}
            <p>
              Notifications omit site addresses and inspected text. At most one
              alert appears per minute.
            </p>
            <h2>Browser protection</h2>
            <div className="button-row">
              <a href="#providers">AI website protection</a>
              <a href="#sites">Phishing warnings and exceptions</a>
              <a href="#policies">Detection policies</a>
            </div>
            <h2>Privacy and data</h2>
            <a href="#privacy" className="button secondary">
              Open Privacy Center
            </a>
            <Toggle
              title="Detailed website alerts"
              detail="Show up to 20 masked findings per alert. Turn off to show up to three."
              disabled={saving}
              checked={preferences.ui.detailedAlerts}
              onChange={(enabled) =>
                void update(() => setUiSetting("detailedAlerts", enabled))
              }
            />
            <h2>Threat intelligence and advanced settings</h2>
            <Backend backend={preferences.backend} update={update} />
            <Intelligence preferences={preferences} update={update} />
            <SettingsPortability update={update} />
            <label className="policy-control">
              History retention
              <select
                value={preferences.retentionDays}
                disabled={saving}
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
            <h2>About SkyPatra AI</h2>
            <p>
              Version {webext.runtime.getManifest().version} · Local inspection
            </p>
            <a href="#diagnostics">Run diagnostics</a>
            <button
              className="button secondary"
              onClick={() =>
                void update(async () => {
                  const result = await setUiSetting(
                    "onboardingComplete",
                    false,
                  );
                  location.hash = "overview";
                  return result;
                })
              }
            >
              Review setup
            </button>
            <Toggle
              title="Save local audit history"
              detail="Store up to 200 inspection summaries on this device. Inspected text stays in the dashboard until you clear it or leave the inspection view."
              disabled={saving}
              checked={preferences.auditEnabled}
              onChange={(enabled) =>
                void update(() => setAuditEnabled(enabled))
              }
            />
            <a className="button secondary" href="#audit">
              Manage audit history <ArrowRight size={16} />
            </a>
          </section>
        );
        break;
      case "gateway":
      case "agents":
        content = (
          <section className="card planned">
            <CircleHelp size={30} />
            <h2>Planned feature</h2>
            <a className="button secondary" href="#inspection">
              Go to Live Inspection <ArrowRight size={16} />
            </a>
          </section>
        );
        break;
    }
  }

  return (
    <div className="app">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar">
        <a className="brand" href="#overview">
          <img src="./icons/48.png" alt="" width="42" height="42" />
          <span>
            <strong>
              SkyPatra <em>AI</em>
            </strong>
            <small>AI Security &amp; Data Protection Platform</small>
          </span>
        </a>
        <nav aria-label="Main navigation">
          {navigation.map(({ id, name, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={page === id ? "page" : undefined}
            >
              <Icon size={18} />
              <span>{name}</span>
              {(id === "agents" || id === "gateway") && <small>Planned</small>}
            </a>
          ))}
        </nav>
        <div className="sidebar-footer">
          <Activity size={16} />
          <span>
            Version{" "}
            {webext.runtime?.id
              ? webext.runtime.getManifest().version
              : "0.14.0"}
          </span>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="breadcrumb">
            Console <ChevronRight size={15} /> {current.name}
          </span>
          <span className="chip online">
            <span className="status-dot" /> On-device
          </span>
        </header>
        <main id="main-content" tabIndex={-1}>
          <div className="intro">
            <h1>{current.name}</h1>
            <p>{current.description}</p>
          </div>
          {preferences?.degraded && (
            <p className="notice" role="alert">
              {preferences.degraded === "rules"
                ? "A ruleset failed verification. Using the last valid ruleset."
                : "Invalid saved settings. Defaults are active. Check site access before continuing."}
            </p>
          )}
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          <Suspense fallback={<p role="status">Loading page…</p>}>
            {content ??
              (!error && <p role="status">Loading local preferences...</p>)}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
