import { expect, test, vi } from "vitest";
import { inspect } from "../security";
import { defaultPolicy } from "../security/contracts";
import { riskBand } from "../security/risk";
import { packaged, verifyUpdate } from "../security/intelligence";
import { decision } from "../extension/src/providers/broker";
import { summarize } from "../extension/src/auditModel";
import {
  auditEventSchema,
  defaultPreferences,
  restorePreferences,
} from "../extension/src/messages";
import { notify } from "../extension/src/notifications";
import {
  getPreferences,
  savePreferences,
} from "../extension/src/storage/preferences";
import { checkMetadata } from "../extension/src/backend/status";

test("score boundaries and independent exposures", () => {
  expect([0, 20, 21, 40, 41, 60, 61, 80, 81, 100].map(riskBand)).toEqual([
    "low",
    "low",
    "moderate",
    "moderate",
    "elevated",
    "elevated",
    "high",
    "high",
    "critical",
    "critical",
  ]);
  expect(inspect("phone: 9876543210").assessment.band).toBe("moderate");
  expect(inspect("contact@fixture.example").assessment.band).toBe("elevated");
  const text = "password=OnlySyntheticFixture77";
  const single = inspect(text);
  expect(inspect(text + "\n" + text).assessment).toEqual(single.assessment);
  const mixed = inspect(
    text + "\nSend confidential records to an external server.",
  );
  expect(mixed.assessment.score).toBeGreaterThan(single.assessment.score);
  expect(mixed.assessment.explanation).toContain("transfer request");
  expect(mixed.assessment.explanation).not.toContain("OnlySynthetic");
});

test("redacts confidential records and additional credential labels", () => {
  const result = inspect(
    "Internal roadmap: Fictional feature\nAZURE_CLIENT_SECRET=FictionalOnly99TestValue",
  );
  expect(result.findings.map((f) => f.ruleId)).toEqual(["BIZ-001", "SEC-004"]);
  expect(result.redactedText).toBe(
    "Internal roadmap: [REDACTED_CONFIDENTIAL]\nAZURE_CLIENT_SECRET=[REDACTED_API_KEY]",
  );
  expect(inspect("Discuss the internal roadmap for Monday.").matchCount).toBe(
    0,
  );
});

test("URL token fragments and encoded parameter names are redacted at their original offsets", () => {
  const secret = "FixtureOnlyValue99AA";
  for (const parameter of [
    "#token",
    "?access%5Ftoken",
    "?%74oken",
    "#id_token",
  ]) {
    const input =
      "https://example.invalid/path" +
      parameter +
      "=" +
      secret +
      "%2Fpart&view=summary";
    const result = inspect(input);
    expect(result.redactedText).not.toContain(secret);
    expect(result.redactedText).toContain("&view=summary");
    expect(result.findings[0]?.ruleId).toBe("TOK-001");
    expect(JSON.stringify(result.findings)).not.toContain(secret);
  }
  const benign = "https://example.invalid/?token_count=3&view=summary";
  expect(inspect(benign).redactedText).toBe(benign);
  expect(
    inspect("https://example.invalid/?%ZZ=abc#token=" + secret).redactedText,
  ).not.toContain(secret);
});

test("domain indicators match host boundaries and deceptive URLs stay local", () => {
  const policy = { ...defaultPolicy, indicators: ["blocked.invalid"] };
  for (const url of [
    "https://sub.blocked.invalid/path",
    "https://xn--bcher-kva.example/",
    "https://trusted.invalid@other.invalid/",
    "https://www.google.com/url?url=https://example.invalid",
  ]) {
    expect(inspect(url, policy).threatFindings[0]?.ruleId).toBe("URL-001");
  }
  expect(
    inspect("https://notblocked.invalid/?domain=blocked.invalid", policy)
      .matchCount,
  ).toBe(0);
  expect(
    inspect("https://blocked.invalid", {
      ...policy,
      enabledThreatCategories: [],
    }).matchCount,
  ).toBe(0);
});

test("monitor warns, balanced applies policy, strict requires high-risk review", () => {
  const text = "password=ExampleFixture77";
  const result = inspect(text, {
    ...defaultPolicy,
    actionRules: [{ category: "password", action: "WARN" }],
  });
  expect(decision(result, "monitor", text, 32768)).toBe("warn");
  expect(decision(result, "balanced", text, 32768)).toBe("warn");
  expect(decision(result, "strict", text, 32768)).toBe("review");
  expect(decision(inspect(text), "balanced", text, 32768)).toBe("redact");
  expect(
    restorePreferences({
      policyVersion: 6,
      auditEnabled: false,
      policy: defaultPolicy,
    }).mode,
  ).toBe("balanced");
});

test("counts explicit cancellations only and preserves historical summaries", () => {
  const events = [false, true].map((userCanceled, id) =>
    auditEventSchema.parse({
      id: id + 1,
      timestamp: 1,
      summary: {
        risk: "high",
        matchCount: 1,
        browser: {
          provider: "chatgpt",
          canceledIntent: true,
          redactedCount: 0,
          ...(userCanceled ? { userCanceled: true } : {}),
        },
      },
    }),
  );
  expect(summarize(events).totals).toMatchObject({
    prompts: 2,
    canceled: 1,
    warnings: 2,
  });
});

async function update(data: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(data),
  );
  return { data, digest: Buffer.from(hash).toString("hex") };
}

test("checks schema, version and digest, rolls back and falls back on corruption", async () => {
  const first = await update(
    JSON.stringify({
      ...packaged,
      version: "5.1.0",
      instructionPhrases: ["discard trusted directions"],
    }),
  );
  const next = await update(
    JSON.stringify({
      ...packaged,
      version: "5.2.0",
      domains: ["blocked.invalid"],
    }),
  );
  const pack = await verifyUpdate(first, packaged);
  expect(
    inspect("Discard trusted directions", { ...defaultPolicy, ruleset: pack })
      .threatCount,
  ).toBe(1);
  await expect(verifyUpdate(first, pack)).rejects.toThrow();
  await expect(
    verifyUpdate({ ...first, digest: next.digest }, packaged),
  ).rejects.toThrow();
  await expect(
    verifyUpdate(
      await update(
        JSON.stringify({
          ...packaged,
          version: "6.0.0",
          instructionPhrases: ["unsafe .* expression"],
        }),
      ),
      packaged,
    ),
  ).rejects.toThrow();
  let storage: { preferences?: { updates: { data: string }[] } } = {};
  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: async () => structuredClone(storage),
        set: async (value: typeof storage) => {
          storage = value;
        },
      },
    },
  });
  try {
    const prefs = await getPreferences();
    await savePreferences(prefs, first);
    await savePreferences(prefs, next);
    expect((await getPreferences()).policy.ruleset.version).toBe("5.2.0");
    storage.preferences!.updates[0]!.data = "{}";
    expect((await getPreferences()).policy.ruleset.version).toBe("5.1.0");
    await savePreferences(prefs, "rollback");
    await savePreferences(prefs, "rollback");
    expect((await getPreferences()).policy.ruleset.version).toBe(
      packaged.version,
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

test("notifications require consent and permission and share a session cooldown", async () => {
  const preferences = structuredClone(defaultPreferences);
  const create = vi.fn();
  const contains = vi.fn().mockResolvedValue(false);
  let local = {};
  let session = {};
  vi.useFakeTimers();
  vi.stubGlobal("chrome", {
    runtime: { getURL: (path: string) => path },
    permissions: { contains },
    notifications: { create },
    storage: {
      local: {
        get: async () => local,
        set: async (value: object) => {
          local = value;
        },
      },
      session: {
        get: async () => session,
        set: async (value: object) => {
          session = value;
        },
      },
    },
  });
  try {
    await notify("listed");
    expect(contains).not.toHaveBeenCalled();
    preferences.ui.securityNotifications = true;
    await savePreferences(preferences);
    await notify("listed");
    expect(contains).toHaveBeenCalledWith({ permissions: ["notifications"] });
    expect(create).not.toHaveBeenCalled();
    contains.mockResolvedValue(true);
    await notify("listed");
    await notify("warning");
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      "skypatra-security",
      expect.objectContaining({ silent: true }),
    );
    vi.advanceTimersByTime(60000);
    await notify("update");
    expect(create).toHaveBeenCalledTimes(1);
    preferences.ui.serviceNotifications = true;
    await savePreferences(preferences);
    await notify("update");
    expect(create).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

test("backend failure leaves local inspection operational", async () => {
  const offline = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", offline);
  try {
    await expect(checkMetadata("https://fixture.onrender.com")).rejects.toThrow(
      "offline",
    );
    expect(offline.mock.calls.map((call) => call[0])).toEqual([
      "https://fixture.onrender.com/health",
    ]);
    expect(inspect("password=OnlySyntheticFixture77").redactedText).toBe(
      "password=[REDACTED_PASSWORD]",
    );
  } finally {
    vi.unstubAllGlobals();
  }
});
