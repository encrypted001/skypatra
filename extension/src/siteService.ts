import {
  canonicalHostname,
  scoreSite,
  shouldWarnSite,
  urlSignals,
} from "../../security/siteRisk";
import {
  importSigningKey,
  verifyUpdateData,
} from "../../security/intelligence";
import { fetchThreats } from "./backend/status";
import { getPreferences } from "./storage/preferences";
import {
  activeEntries,
  day,
  emptyDatabase,
  restoreDatabase,
  updateDatabase,
  type Database,
  type SiteMessage,
} from "./siteDatabase";
import { isFirefox, webext } from "./webext";
import { notify } from "./notifications";

export const siteAlarm = "website-intelligence";
export const siteRepairAlarm = "website-intelligence-repair";
let pending = Promise.resolve();
export function siteQueue<T>(task: () => Promise<T>) {
  const next = pending.then(task);
  pending = next.then(
    () => {},
    () => {},
  );
  return next;
}

export async function navigationNotice(tabId: number, url: string) {
  const address = new URL(url);
  if (!["http:", "https:"].includes(address.protocol)) return;
  const state = await storage();
  const host = canonicalHostname(address);
  const signals = urlSignals(address);
  if (activeEntries(state).has(host)) signals.push("listed");
  const score = scoreSite(signals, state.trusted.includes(host));
  const warning = shouldWarnSite(score, state.threshold);
  if (warning) void notify(signals.includes("listed") ? "listed" : "warning");
  await webext.action.setTitle({
    tabId,
    title: warning
      ? "Skypatra.ai · " + score.level + " risk. Check current page."
      : "Open Skypatra.ai",
  });
  if (!state.blocking)
    await webext.action.setBadgeText({ tabId, text: warning ? "!" : "" });
}
const permission: chrome.permissions.Permissions = {
  permissions: ["declarativeNetRequest"],
};

function withoutSigning(state: Database): Database {
  const previous =
    state.previous?.source === "Local import" ? state.previous : undefined;
  return {
    ...state,
    current:
      state.current?.source === "Local import" ? state.current : previous,
    previous: state.current?.source === "Local import" ? previous : undefined,
    signing: undefined,
    automatic: false,
    lastAttempt: 0,
  };
}

async function serviceGrant(endpoint: string) {
  return webext.permissions.contains({ origins: [endpoint + "/*"] });
}

async function storage(value?: Database) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("skypatra-sites", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("data");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<Database>((resolve, reject) => {
      const tx = db.transaction("data", value ? "readwrite" : "readonly");
      const store = tx.objectStore("data");
      const operation = value ? store.put(value, "state") : store.get("state");
      tx.oncomplete = () => resolve(value ?? restoreDatabase(operation.result));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function schedule(state: Database) {
  const now = Date.now();
  const expires = state.current?.expires ?? 0;
  const starts = state.current?.updated ?? 0;
  const dates = [starts, expires, state.pauseUntil].filter(
    (time) => time > now,
  );
  if (state.automatic)
    dates.push(Math.max(now + 60000, state.lastAttempt + day));
  if (dates.length)
    await webext.alarms.create(siteAlarm, { when: Math.min(...dates) });
  else await webext.alarms.clear(siteAlarm);
}

async function configureRules(state: Database) {
  if (isFirefox() || !(await webext.permissions.contains(permission))) return;
  const now = Date.now();
  const dnr = chrome.declarativeNetRequest;
  const rules = await dnr.getDynamicRules();
  const active = state.blocking && state.pauseUntil <= now;
  const hosts = active
    ? [...activeEntries(state).keys()].filter(
        (host) => !state.trusted.includes(host),
      )
    : [];
  await dnr.updateDynamicRules({
    removeRuleIds: rules
      .filter((rule) => rule.id >= 12000 && rule.id < 12500)
      .map((rule) => rule.id),
    addRules: hosts.map((host, index) => ({
      id: 12000 + index,
      priority: 1,
      action: { type: chrome.declarativeNetRequest.RuleActionType.BLOCK },
      condition: {
        regexFilter:
          "^https?://([^/?#]*@)?" +
          host.replaceAll(".", "\\.") +
          "\\.?(:[0-9]+)?([/?#]|$)",
        resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
      },
    })),
  });
  if (dnr.setExtensionActionOptions)
    await dnr
      .setExtensionActionOptions({ displayActionCountAsBadgeText: active })
      .catch(() => {});
}

function scheduleRepair() {
  return webext.alarms.create(siteRepairAlarm, { when: Date.now() + 60000 });
}

async function reconcile(state: Database) {
  await configureRules(state);
  await schedule(state);
  await webext.alarms.clear(siteRepairAlarm).catch(() => {});
}

async function commit(before: Database, next: Database) {
  // If the worker stops between storage and DNR, the alarm reconciles the
  // browser rules with the committed snapshot.
  await scheduleRepair();
  try {
    await storage(next);
    await reconcile(next);
  } catch (error) {
    try {
      await storage(before);
      await reconcile(before);
    } catch {
      // Leave the repair alarm armed if reopening or rollback also failed.
    }
    throw error;
  }
  return next;
}

async function beginSync(automatic: boolean) {
  const state = await storage();
  const now = Date.now();
  if (automatic && (!state.automatic || now - state.lastAttempt < day))
    throw Error("Automatic update is not due");
  if (now - state.lastAttempt < 3600000) throw Error("Wait before retrying");
  const endpoint = (await getPreferences()).backend.endpoint;
  const signing = state.signing;
  if (
    !signing ||
    endpoint !== signing.endpoint ||
    !(await serviceGrant(endpoint))
  )
    throw Error("Configure service access first");
  const attempted = { ...state, lastAttempt: now };
  await storage(attempted);
  if (attempted.automatic) await schedule(attempted);
  return { endpoint, signing, now };
}

// Network waits must not delay local checks, expiry or permission changes.
export async function syncSites(automatic = false) {
  const { endpoint, signing, now } = await siteQueue(() =>
    beginSync(automatic),
  );
  try {
    const data = await verifyUpdateData(
      await fetchThreats(endpoint),
      signing.key,
    );
    return await siteQueue(async () => {
      const current = await storage();
      if (
        current.lastAttempt !== now ||
        (automatic && !current.automatic) ||
        current.signing?.endpoint !== endpoint ||
        current.signing.key !== signing.key ||
        (await getPreferences()).backend.endpoint !== endpoint ||
        !(await serviceGrant(endpoint))
      )
        throw Error("Service configuration changed");
      return commit(
        current,
        updateDatabase(current, data, "Signed Render snapshot"),
      );
    });
  } catch (error) {
    void notify("update");
    throw error;
  }
}

export async function refreshSites() {
  await scheduleRepair();
  const before = await storage();
  let state = before;
  if (state.signing) {
    const endpoint = (await getPreferences()).backend.endpoint;
    if (endpoint !== state.signing.endpoint || !(await serviceGrant(endpoint)))
      state = withoutSigning(state);
  }
  if (
    state.blocking &&
    (isFirefox() || !(await webext.permissions.contains(permission)))
  )
    state = { ...state, blocking: false };
  if (state === before) await reconcile(state);
  else await commit(before, state);
  return state.automatic && Date.now() - state.lastAttempt >= day;
}

export async function disconnectSites() {
  const state = await storage();
  if (state.signing || state.automatic)
    await commit(state, withoutSigning(state));
}

export async function siteRequest(message: SiteMessage) {
  const state = await storage();
  switch (message.type) {
    case "site.status":
      return state;
    case "site.import":
      if (new TextEncoder().encode(message.json).length > 65536)
        throw Error("Oversized list");
      return commit(
        state,
        updateDatabase(state, JSON.parse(message.json), "Local import"),
      );
    case "site.signing": {
      if (!message.key) return commit(state, withoutSigning(state));
      const endpoint = (await getPreferences()).backend.endpoint;
      if (!endpoint || !(await serviceGrant(endpoint)))
        throw Error("Configure service access first");
      if (
        state.signing?.endpoint === endpoint &&
        state.signing.key === message.key
      )
        return state;
      await importSigningKey(message.key);
      return commit(state, {
        ...withoutSigning(state),
        signing: { endpoint, key: message.key },
      });
    }
    case "site.settings": {
      const { threshold, blocking, automatic, trusted } = message;
      if (
        blocking &&
        (isFirefox() || !(await webext.permissions.contains(permission)))
      )
        throw Error("Permission required");
      if (automatic) {
        const endpoint = (await getPreferences()).backend.endpoint;
        if (
          !state.signing ||
          endpoint !== state.signing.endpoint ||
          !(await serviceGrant(endpoint))
        )
          throw Error("Configure a service and signing key first");
      }
      return commit(state, {
        ...state,
        threshold,
        blocking,
        automatic,
        trusted: [...new Set(trusted)],
      });
    }
    case "site.pause":
      return commit(state, {
        ...state,
        pauseUntil: message.paused ? Date.now() + 900000 : 0,
      });
    case "site.clear":
      return commit(state, {
        ...emptyDatabase,
        lastAttempt: state.lastAttempt,
      });
    case "site.record": {
      const prefs = await getPreferences();
      if (message.score > scoreSite(message.signals).score)
        throw Error("Invalid score");
      if (
        !message.feedback &&
        (message.signals.includes("listed") ||
          (message.score >= state.threshold &&
            new Set(message.signals).size >= 2))
      )
        void notify(message.signals.includes("listed") ? "listed" : "warning");
      if (!prefs.auditEnabled && !message.feedback) return state;
      const time = Date.now();
      const last = state.history[0];
      if (
        last &&
        time - last.time < 60000 &&
        last.score === message.score &&
        last.feedback === message.feedback &&
        last.signals.join() === message.signals.join()
      )
        return state;
      const next = {
        ...state,
        history: [
          {
            time,
            score: message.score,
            signals: message.signals,
            feedback: message.feedback,
          },
          ...state.history,
        ].slice(0, 50),
      };
      await storage(next);
      return next;
    }
  }
}

export async function clearSites(reset: boolean) {
  const state = await storage();
  if (reset) await commit(state, emptyDatabase);
  else await storage({ ...state, history: [] });
}
