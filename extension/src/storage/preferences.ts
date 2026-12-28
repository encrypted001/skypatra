import { isFirefox, webext } from "../webext";
import {
  packaged,
  verifyUpdate,
  updateSchema,
} from "../../../security/intelligence";
import type { z } from "zod";
import {
  restorePreferences,
  preferencesSchema,
  settingsFileSchema,
  type SettingsFile,
  type Preferences,
} from "../messages";

const key = "preferences";

// Firefox content scripts share storage.local. Keep configuration in the
// extension origin's IndexedDB there, and publish only a change marker.
async function firefoxPreferences(value?: object): Promise<unknown> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("skypatra-preferences", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("settings");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction(
        "settings",
        value ? "readwrite" : "readonly",
      );
      const store = tx.objectStore("settings");
      const request = value ? store.put(value, key) : store.get(key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    database.close();
  }
}

async function readStored() {
  return (
    isFirefox()
      ? await firefoxPreferences()
      : (await webext.storage.local.get(key))[key]
  ) as { updates?: unknown } | undefined;
}

export async function getPreferences(): Promise<Preferences> {
  const stored = await readStored();
  const raw = stored?.updates;
  const current = { ...restorePreferences(stored) };
  current.policy = { ...current.policy, ruleset: packaged };
  if (current.degraded === "settings") return current;
  if (!Array.isArray(raw) || raw.length > 2) {
    if (raw !== undefined) current.degraded = "rules";
    return current;
  }
  for (const update of raw.slice(0, 2)) {
    try {
      current.policy.ruleset = await verifyUpdate(
        update,
        packaged,
        current.signingKey,
      );
      break;
    } catch {
      current.degraded = "rules";
    }
  }
  return current;
}

export async function exportSettings(): Promise<SettingsFile> {
  const { browser, mode, ui, policy } = await getPreferences();
  const { ruleset, ...portablePolicy } = policy;
  const raw = (await readStored())?.updates;
  let localRules: SettingsFile["localRules"];
  if (Array.isArray(raw)) {
    for (const item of raw.slice(0, 2)) {
      const parsed = settingsFileSchema.shape.localRules.safeParse(item);
      if (!parsed.success || !parsed.data) continue;
      try {
        const verified = await verifyUpdate(parsed.data, packaged);
        if (JSON.stringify(verified) === JSON.stringify(ruleset)) {
          localRules = parsed.data;
          break;
        }
      } catch {
        // Only a valid, currently active local rule bundle is portable.
      }
    }
  }
  return settingsFileSchema.parse({
    format: "skypatra-settings",
    version: 1,
    mode,
    ui,
    browser,
    policy: portablePolicy,
    localRules,
  });
}

export async function savePreferences(
  preferences: Preferences,
  change?: z.infer<typeof updateSchema> | "rollback" | "reset",
) {
  const raw = (await readStored())?.updates;
  const updates = Array.isArray(raw)
    ? raw.slice(0, 2).filter((item) => updateSchema.safeParse(item).success)
    : [];
  if (change === "reset") updates.length = 0;
  if (change === "rollback") updates.shift();
  else if (change && change !== "reset") updates.unshift(change);
  const validated = preferencesSchema.parse({
    ...preferences,
    degraded: undefined,
    policy: { ...preferences.policy, ruleset: packaged },
  });
  delete validated.degraded;
  const stored = {
    ...validated,
    policyVersion: 9,
    updates: updates.slice(0, 2),
  };
  if (isFirefox()) {
    await firefoxPreferences(stored);
    await webext.storage.local.set({ [key]: crypto.randomUUID() });
  } else {
    await webext.storage.local.set({ [key]: stored });
  }
}
