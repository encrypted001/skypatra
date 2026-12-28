import { isFirefox, webext } from "./webext";
import { siteMessage } from "./siteDatabase";
import { notify } from "./notifications";
import {
  clearSites,
  disconnectSites,
  refreshSites,
  siteAlarm,
  siteRepairAlarm,
  siteRequest,
  siteQueue,
  syncSites,
  navigationNotice,
} from "./siteService";
import { packaged, verifyUpdate } from "../../security/intelligence";
import {
  defaultPreferences,
  isExtensionPageSender,
  messageSchema,
  settingsFileMaxBytes,
  type Message,
} from "./messages";
import { clearAudit, listAudit, recordAudit } from "./storage/audit";
import {
  exportSettings,
  getPreferences,
  savePreferences,
} from "./storage/preferences";

import { categories, categoryDetails } from "../../security/categories";
import { promptCategories } from "../../security/threats/catalog";
import { MAX_POLICY_RULES } from "../../security/policy";
import { checkMetadata, fetchSignedRules } from "./backend/status";
import {
  authorizedProvider,
  clearEditReceipts,
  handleBrowserMessage,
  hasSitePermission,
  invalidateBrowserTabs,
  reconcileBrowserScripts,
} from "./providers/broker";

const extensionPages = ["index.html", "popup.html"].map((page) =>
  webext.runtime.getURL(page),
);
const trustedStorage = isFirefox()
  ? Promise.resolve()
  : (webext.storage.local.setAccessLevel?.({
      accessLevel: "TRUSTED_CONTEXTS",
    }) ?? Promise.resolve());
void trustedStorage.catch(() => {});

const cleanupName = "history-expiry";
async function scheduleHistory(days: number) {
  if (!days) {
    await webext.alarms.clear(cleanupName);
    return;
  }
  if (!(await webext.alarms.get(cleanupName))) {
    await webext.alarms.create(cleanupName, { periodInMinutes: 60 });
  }
}

async function maintainHistory() {
  await trustedStorage;
  const { retentionDays } = await getPreferences();
  await scheduleHistory(retentionDays);
  if (retentionDays) await listAudit(retentionDays);
}
webext.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === cleanupName) void queue(maintainHistory).catch(() => {});
  if (alarm.name === siteAlarm)
    void siteQueue(refreshSites)
      .then((due) => (due ? syncSites(true) : undefined))
      .catch(() => {});
  if (alarm.name === siteRepairAlarm)
    void siteQueue(refreshSites).catch(() => {});
});

async function handle(message: Exclude<Message, { type: "rules.remote" }>) {
  await trustedStorage;
  switch (message.type) {
    case "ui.theme": {
      const current = await getPreferences();
      const next = { ...current, ui: { ...current.ui, theme: message.theme } };
      await savePreferences(next);
      return next;
    }
    case "ui.setting": {
      if (
        message.enabled &&
        message.key.endsWith("Notifications") &&
        !(await webext.permissions.contains({ permissions: ["notifications"] }))
      )
        throw Error("Notification permission required");
      const current = await getPreferences();
      const next = {
        ...current,
        ui: { ...current.ui, [message.key]: message.enabled },
      };
      await savePreferences(next);
      return next;
    }
    case "backend.set": {
      const current = await getPreferences();
      if (message.endpoint !== current.backend.endpoint)
        await siteQueue(disconnectSites);
      const backend =
        message.endpoint === current.backend.endpoint
          ? current.backend
          : message.endpoint
            ? { endpoint: message.endpoint }
            : {};
      const next = { ...current, backend };
      await savePreferences(next);
      if (
        current.backend.endpoint &&
        current.backend.endpoint !== backend.endpoint
      ) {
        const origins = [current.backend.endpoint + "/*"];
        if (
          (await webext.permissions.contains({ origins })) &&
          !(await webext.permissions.remove({ origins }))
        ) {
          throw new Error("Revoke the old service grant in Chrome.");
        }
      }
      return next;
    }
    case "backend.check":
      return { state: "unconfigured" };
    case "browser.setting":
    case "browser.site":
    case "browser.custom.save":
    case "browser.custom.remove": {
      const current = await getPreferences();
      const browser = { ...current.browser };
      if (message.type === "browser.setting") {
        browser[message.key] = message.enabled;
      } else if (message.type === "browser.site") {
        const sites = new Set(browser.sites);
        if (message.enabled) {
          if (!(await hasSitePermission(message.provider)))
            return { ok: false };
          sites.add(message.provider);
        } else {
          sites.delete(message.provider);
        }
        browser.sites = [...sites];
      } else {
        const origin =
          message.type === "browser.custom.save"
            ? message.site.origin
            : message.origin;
        const custom = (browser.custom ?? []).filter(
          (site) => site.origin !== origin,
        );
        if (message.type === "browser.custom.save") {
          if (
            message.site.enabled &&
            !(await webext.permissions.contains({ origins: [origin + "/*"] }))
          ) {
            return { ok: false };
          }
          custom.push(message.site);
        }
        browser.custom = custom;
      }
      const next = { ...current, browser };
      await savePreferences(next);
      clearEditReceipts();
      await invalidateBrowserTabs();
      await reconcileBrowserScripts();
      if (message.type === "browser.setting" && message.key === "automatic")
        void notify("status", browser.automatic);
      if (message.type === "browser.custom.remove") {
        const origins = [message.origin + "/*"];
        if (
          (await webext.permissions.contains({ origins })) &&
          !(await webext.permissions.remove({ origins }))
        ) {
          throw new Error("Could not revoke website access.");
        }
      }
      return next;
    }
    case "preferences.export":
      return exportSettings();
    case "preferences.import": {
      const { settings } = message;
      if (
        new TextEncoder().encode(JSON.stringify(settings)).length >
        settingsFileMaxBytes
      )
        return { ok: false };
      const current = await getPreferences();
      let localRules = settings.localRules;
      if (localRules) {
        const verified = await verifyUpdate(localRules, packaged);
        if (JSON.stringify(verified) === JSON.stringify(current.policy.ruleset))
          localRules = undefined;
        else await verifyUpdate(localRules, current.policy.ruleset);
      }
      await savePreferences(
        {
          ...current,
          mode: settings.mode,
          ui: {
            ...settings.ui,
            securityNotifications: false,
            serviceNotifications: false,
          },
          policy: { ...settings.policy, ruleset: current.policy.ruleset },
          browser: {
            ...settings.browser,
            automatic: false,
            universal: false,
            custom: settings.browser.custom?.map((site) => ({
              ...site,
              enabled: false,
            })),
          },
        },
        localRules,
      );
      clearEditReceipts();
      await invalidateBrowserTabs();
      await reconcileBrowserScripts();
      const retained = new Set(
        settings.browser.custom?.map(({ origin }) => origin),
      );
      for (const site of current.browser.custom ?? []) {
        if (retained.has(site.origin)) continue;
        const origins = [site.origin + "/*"];
        if (
          (await webext.permissions.contains({ origins })) &&
          !(await webext.permissions.remove({ origins }))
        ) {
          throw new Error("Could not revoke a removed site's access.");
        }
      }
      return getPreferences();
    }
    case "preferences.reset": {
      await siteQueue(() => clearSites(true));
      await savePreferences(defaultPreferences, "reset");
      clearEditReceipts();
      await invalidateBrowserTabs();
      await reconcileBrowserScripts();
      await scheduleHistory(0);
      const grants = await webext.permissions.getAll();
      if (grants.permissions?.includes("notifications"))
        await webext.permissions.remove({ permissions: ["notifications"] });
      const origins = grants.origins ?? [];
      if (origins.length && !(await webext.permissions.remove({ origins }))) {
        throw new Error("Some site permissions could not be revoked.");
      }
      return defaultPreferences;
    }
    case "rules.install":
    case "rules.rollback": {
      const current = await getPreferences();
      if (message.type === "rules.install") {
        current.policy.ruleset = await verifyUpdate(
          message.update,
          current.policy.ruleset,
        );
        await savePreferences(current, message.update);
      } else {
        await savePreferences(current, "rollback");
      }
      return getPreferences();
    }
    case "preferences.mode":
    case "preferences.retention":
    case "preferences.indicators": {
      const current = await getPreferences();
      if (message.type === "preferences.mode") current.mode = message.mode;
      if (message.type === "preferences.indicators")
        current.policy.indicators = message.indicators;
      if (message.type === "preferences.retention") {
        current.retentionDays = message.days;
        await savePreferences(current);
        await scheduleHistory(message.days);
        await listAudit(message.days);
        return current;
      }
      await savePreferences(current);
      return current;
    }
    case "preferences.get":
      return getPreferences();
    case "preferences.audit": {
      const next = {
        ...(await getPreferences()),
        auditEnabled: message.enabled,
      };
      await savePreferences(next);
      return next;
    }
    case "preferences.category": {
      const preferences = await getPreferences();
      const enabled = new Set(preferences.policy.enabledCategories);
      if (message.enabled) enabled.add(message.category);
      else enabled.delete(message.category);
      const next = {
        ...preferences,
        policy: { ...preferences.policy, enabledCategories: [...enabled] },
      };
      await savePreferences(next);
      return next;
    }
    case "preferences.limit": {
      const current = await getPreferences();
      const next = {
        ...current,
        policy: { ...current.policy, maxInputLength: message.limit },
      };
      await savePreferences(next);
      return next;
    }
    case "preferences.exclude": {
      const current = await getPreferences();
      const rules = new Set(current.policy.excludedRules);
      if (message.excluded) rules.add(message.ruleId);
      else rules.delete(message.ruleId);
      const next = {
        ...current,
        policy: { ...current.policy, excludedRules: [...rules] },
      };
      await savePreferences(next);
      return next;
    }
    case "preferences.severity": {
      const current = await getPreferences();
      const severityOverrides = { ...current.policy.severityOverrides };
      if (message.severity === "default")
        delete severityOverrides[message.category];
      else severityOverrides[message.category] = message.severity;
      const next = {
        ...current,
        policy: { ...current.policy, severityOverrides },
      };
      await savePreferences(next);
      return next;
    }
    case "preferences.protection": {
      const current = await getPreferences();
      const policy = { ...current.policy };
      const change = message.change;
      switch (change.kind) {
        case "group": {
          if (change.group === "prompt") {
            policy.enabledThreatCategories = change.enabled
              ? [...promptCategories]
              : [];
          } else {
            const enabled = new Set(policy.enabledCategories);
            for (const category of categories) {
              const secret =
                category !== "ip" &&
                categoryDetails[category][0] === "technical";
              if (secret !== (change.group === "secret")) continue;
              if (change.enabled) enabled.add(category);
              else enabled.delete(category);
            }
            policy.enabledCategories = [...enabled];
          }
          break;
        }
        case "strategy":
          policy.strategy = change.value;
          break;
        case "entropy":
          policy.entropy = { ...policy.entropy, ...change.value };
          break;
        case "threat-category": {
          const enabled = new Set(policy.enabledThreatCategories);
          if (change.enabled) enabled.add(change.category);
          else enabled.delete(change.category);
          policy.enabledThreatCategories = [...enabled];
          break;
        }
        case "threat-add":
          if (policy.threatRules.length >= MAX_POLICY_RULES)
            throw new Error("Threat policy rule limit reached.");
          policy.threatRules = [...policy.threatRules, change.value];
          break;
        case "threat-remove":
          if (
            JSON.stringify(policy.threatRules[change.index]) !==
            JSON.stringify(change.expected)
          )
            throw new Error("Threat policy rule changed.");
          policy.threatRules = policy.threatRules.filter(
            (_, index) => index !== change.index,
          );
          break;
        case "add":
          if (policy.actionRules.length >= MAX_POLICY_RULES)
            throw new Error("Policy rule limit reached.");
          policy.actionRules = [...policy.actionRules, change.value];
          break;
        case "remove":
          if (
            JSON.stringify(policy.actionRules[change.index]) !==
            JSON.stringify(change.expected)
          )
            throw new Error("Policy rule changed.");
          policy.actionRules = policy.actionRules.filter(
            (_, index) => index !== change.index,
          );
          break;
      }
      const next = { ...current, policy };
      await savePreferences(next);
      return next;
    }
    case "audit.record": {
      const prefs = await getPreferences();
      if (prefs.auditEnabled)
        await recordAudit(message.summary, prefs.retentionDays);
      return { ok: true };
    }
    case "audit.list":
      return listAudit((await getPreferences()).retentionDays);
    case "audit.clear":
      await siteQueue(() => clearSites(false));
      clearEditReceipts();
      await clearAudit();
      return { ok: true };
  }
}

let pending = Promise.resolve();
function queue<T>(run: () => Promise<T>) {
  const task = pending.then(run);
  pending = task.then(
    () => {},
    () => {},
  );
  return task;
}

function syncBrowser() {
  void invalidateBrowserTabs().catch(() => {});
  void queue(async () => {
    await trustedStorage;
    await reconcileBrowserScripts();
  }).catch(() => {});
}

async function installRemote(key: string) {
  const initial = await getPreferences();
  const endpoint = initial.backend.endpoint;
  if (!endpoint || (initial.signingKey && initial.signingKey !== key))
    throw new Error("Untrusted rules source.");
  const origins = [endpoint + "/*"];
  if (!(await webext.permissions.contains({ origins })))
    throw new Error("Service permission required.");
  const remote = await fetchSignedRules(endpoint);
  return queue(async () => {
    const current = await getPreferences();
    if (
      current.backend.endpoint !== endpoint ||
      (current.signingKey && current.signingKey !== key) ||
      !(await webext.permissions.contains({ origins }))
    )
      throw new Error("Service settings changed.");
    current.policy.ruleset = await verifyUpdate(
      remote,
      current.policy.ruleset,
      key,
    );
    current.signingKey = key;
    await savePreferences(current, remote);
    return getPreferences();
  });
}

let lastBackendAttempt = 0;
let backendRequest:
  | { endpoint: string; result: ReturnType<typeof checkBackendEndpoint> }
  | undefined;
async function runBackendCheck() {
  const { backend } = await getPreferences();
  const { endpoint } = backend;
  if (!endpoint) return { state: "unconfigured" };
  if (!(await webext.permissions.contains({ origins: [`${endpoint}/*`] })))
    return { state: "permission" };
  if (backendRequest?.endpoint === endpoint) return backendRequest.result;
  if (
    backend.last &&
    Date.now() >= backend.last.checkedAt &&
    Date.now() - backend.last.checkedAt < 5000
  )
    return { state: "available", status: backend.last };
  if (backendRequest || Date.now() - lastBackendAttempt < 5000)
    return { state: "cooldown" };
  lastBackendAttempt = Date.now();
  const result = checkBackendEndpoint(endpoint);
  backendRequest = { endpoint, result };
  try {
    return await result;
  } finally {
    backendRequest = undefined;
  }
}

async function checkBackendEndpoint(endpoint: string) {
  try {
    const status = await checkMetadata(endpoint);
    return await queue(async () => {
      const current = await getPreferences();
      if (current.backend.endpoint !== endpoint)
        return { state: "unconfigured" };
      if (!(await webext.permissions.contains({ origins: [endpoint + "/*"] })))
        return { state: "permission" };
      await savePreferences({
        ...current,
        backend: { endpoint, last: status },
      });
      return { state: "available", status };
    });
  } catch {
    return { state: "unavailable" };
  }
}
void queue(maintainHistory).catch(() => {});
void siteQueue(refreshSites).catch(() => {});
webext.runtime.onStartup.addListener(syncBrowser);
webext.runtime.onStartup.addListener(
  () => void siteQueue(refreshSites).catch(() => {}),
);
webext.tabs.onUpdated.addListener((id, change) => {
  if (change.url) void navigationNotice(id, change.url).catch(() => {});
});
webext.runtime.onInstalled.addListener(syncBrowser);
webext.runtime.onInstalled.addListener(
  () => void siteQueue(refreshSites).catch(() => {}),
);
webext.permissions.onAdded.addListener(syncBrowser);
webext.permissions.onRemoved.addListener(syncBrowser);
webext.permissions.onAdded.addListener(({ permissions }) => {
  if (permissions?.includes("declarativeNetRequest"))
    void siteQueue(refreshSites).catch(() => {});
});
webext.permissions.onRemoved.addListener(({ permissions }) => {
  void siteQueue(refreshSites).catch(() => {});
  if (permissions?.includes("notifications")) {
    void queue(async () => {
      if (await webext.permissions.contains({ permissions: ["notifications"] }))
        return;
      const current = await getPreferences();
      await savePreferences({
        ...current,
        ui: {
          ...current.ui,
          securityNotifications: false,
          serviceNotifications: false,
        },
      });
    }).catch(() => {});
  }
});
webext.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.preferences) {
    clearEditReceipts();
    void invalidateBrowserTabs().catch(() => {});
  }
});

webext.runtime.onMessage.addListener((input: unknown, sender, respond) => {
  if (!isExtensionPageSender(sender, webext.runtime.id, extensionPages)) {
    const provider = authorizedProvider(sender, webext.runtime.id);
    if (!provider) return;
    void queue(async () => {
      await trustedStorage;
      return handleBrowserMessage(input, sender, provider);
    }).then(respond, () => respond({ ok: false }));
    return true;
  }
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) {
    const site = siteMessage.safeParse(input);
    if (site.success) {
      if (site.data.type === "site.sync") {
        void trustedStorage
          .then(() => syncSites())
          .then(respond, () => respond({ ok: false }));
        return true;
      }
      void siteQueue(async () => {
        await trustedStorage;
        return siteRequest(site.data);
      }).then(respond, () => respond({ ok: false }));
      return true;
    }
    respond({ ok: false });
    return;
  }

  const message = parsed.data;
  const task =
    message.type === "backend.check"
      ? trustedStorage.then(runBackendCheck)
      : message.type === "rules.remote"
        ? trustedStorage.then(() => installRemote(message.key))
        : queue(() => handle(message));
  void task.then(
    (result) => respond(result),
    () => respond({ ok: false }),
  );
  return true;
});
