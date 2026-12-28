import { expect, test, vi } from "vitest";
import {
  verifyUpdate,
  packaged,
  signedUpdateSchema,
} from "../security/intelligence";
import { inspect } from "../security";
import { defaultPolicy } from "../security/contracts";
import {
  auditEventSchema,
  isExtensionPageSender,
  messageSchema,
  restorePreferences,
} from "../extension/src/messages";
import { backendEndpointSchema } from "../extension/src/backend/contracts";
import {
  checkMetadata,
  fetchSignedRules,
} from "../extension/src/backend/status";
import { fromContent } from "../extension/src/providers/protocol";
import {
  getPreferences,
  savePreferences,
} from "../extension/src/storage/preferences";

test("restricted source excerpts are masked while ordinary code remains available", () => {
  const code = "const example = 123;\nreturn example;";
  expect(inspect(code).matchCount).toBe(0);
  const text = "// Proprietary\n" + code;
  expect(inspect(text).redactedText).toBe(
    "// Proprietary\n[REDACTED_SOURCE_CODE]",
  );
  expect(
    inspect(text, { ...defaultPolicy, excludedRules: ["BIZ-002"] }).matchCount,
  ).toBe(0);
  expect(inspect("Confidential document: synthetic draft").redactedText).toBe(
    "Confidential document: [REDACTED_CONFIDENTIAL]",
  );
});

test("rejects malformed senders, privileged content messages and unsafe origins", () => {
  const url = "chrome-extension://example/index.html";
  const sender = { id: "example", url, frameId: 0 };
  expect(
    isExtensionPageSender({ ...sender, origin: "null" }, "example", [url]),
  ).toBe(false);
  expect(
    isExtensionPageSender(
      { ...sender, origin: "https://example.invalid" },
      "example",
      [url],
    ),
  ).toBe(false);
  expect(fromContent.safeParse({ type: "preferences.reset" }).success).toBe(
    false,
  );
  expect(
    fromContent.safeParse({
      type: "browser.scan",
      text: "fixture",
      preview: false,
    }).success,
  ).toBe(false);
  for (const value of [
    "javascript:void(0)",
    "http://test.onrender.com",
    "https://test.onrender.com@fixture.invalid",
    "https://test.onrender.com/?raw=value",
    "https://test.onrender.com:443",
    "https://test.onrender.com#x",
  ]) {
    expect(backendEndpointSchema.safeParse(value).success).toBe(false);
  }
});

test("invalid preferences and corrupted audit timestamps fail safely", () => {
  const bad = restorePreferences({
    policyVersion: 8,
    auditEnabled: true,
    policy: { ...defaultPolicy, limits: 123 },
  });
  expect(bad.degraded).toBe("settings");
  expect(bad.browser.automatic).toBe(false);
  expect(bad.auditEnabled).toBe(false);
  const previous = restorePreferences({
    policyVersion: 7,
    auditEnabled: true,
    policy: defaultPolicy,
  });
  expect(previous.auditEnabled).toBe(true);
  expect(previous.browser.paste).toBeUndefined();
  expect(
    auditEventSchema.safeParse({
      id: 1,
      timestamp: 8640000000000001,
      summary: { risk: "none", matchCount: 0 },
    }).success,
  ).toBe(false);
  expect(
    messageSchema.safeParse({
      type: "audit.record",
      summary: { risk: "none", matchCount: 0, raw: "synthetic" },
    }).success,
  ).toBe(false);
});

test("signed rules require a trusted key, intact data and a newer version", async () => {
  const params = { name: "ECDSA", namedCurve: "P-256" };
  const keys = await crypto.subtle.generateKey(params, true, [
    "sign",
    "verify",
  ]);
  const hex = (buffer: ArrayBuffer) => Buffer.from(buffer).toString("hex");
  const key = hex(await crypto.subtle.exportKey("raw", keys.publicKey));
  const data = JSON.stringify({
    ...packaged,
    version: "5.1.0",
    domains: ["blocked.invalid"],
  });
  const bytes = new TextEncoder().encode(data);
  const signature = hex(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      keys.privateKey,
      bytes,
    ),
  );
  const digest = hex(await crypto.subtle.digest("SHA-256", bytes));
  const signed = { data, signature, digest };
  const valid = await verifyUpdate(signed, packaged, key);
  expect(valid.version).toBe("5.1.0");
  await expect(verifyUpdate(signed, valid, key)).rejects.toThrow();
  await expect(verifyUpdate(signed, packaged)).rejects.toThrow();
  await expect(
    verifyUpdate({ ...signed, data: data + " " }, packaged, key),
  ).rejects.toThrow();
  await expect(
    verifyUpdate({ ...signed, signature: "0".repeat(128) }, packaged, key),
  ).rejects.toThrow();
  expect(signedUpdateSchema.safeParse({ data, digest }).success).toBe(false);
  expect(
    messageSchema.safeParse({ type: "rules.install", update: signed }).success,
  ).toBe(false);
  let storage: { preferences?: { updates: unknown[] } } = {};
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
    await savePreferences({ ...prefs, signingKey: key }, signed);
    expect((await getPreferences()).policy.ruleset.version).toBe("5.1.0");
    storage.preferences!.updates[0] = { ...signed, signature: "0".repeat(128) };
    expect((await getPreferences()).degraded).toBe("rules");
    expect((await getPreferences()).policy.ruleset.version).toBe(
      packaged.version,
    );
    await savePreferences(prefs, "reset");
    expect((await getPreferences()).signingKey).toBeUndefined();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("remote checks reject unsigned responses, oversized responses and redirects", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      new Response("{}", { headers: { "Content-Type": "application/json" } }),
    )
    .mockResolvedValueOnce(
      new Response("x".repeat(65537), {
        headers: { "Content-Type": "application/json" },
      }),
    );
  vi.stubGlobal("fetch", request);
  try {
    const endpoint = "https://fixture.onrender.com";
    await expect(fetchSignedRules(endpoint)).rejects.toThrow();
    await expect(fetchSignedRules(endpoint)).rejects.toThrow();
    expect(request).toHaveBeenCalledWith(
      endpoint + "/api/v1/rules/signed",
      expect.objectContaining({
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        method: "GET",
      }),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

test("a transient metadata failure retries only the failed request", async () => {
  const origin = "https://fixture.onrender.com";
  let checks = 0;
  const signals = new Set<AbortSignal | null | undefined>();
  const request = vi.fn(async (url: string, options: RequestInit) => {
    signals.add(options.signal);
    if (url.endsWith("/health") && ++checks === 1)
      throw new TypeError("Temporary connection failure");
    if (url.endsWith("/health")) return Response.json({ status: "ok" });
    if (url.endsWith("/version")) return Response.json({ version: "5.0.0" });
    return Response.json({
      service: "aegrix-ai",
      name: "Skypatra.ai",
      version: "0.10.0",
      mode: "metadata-only",
    });
  });
  vi.stubGlobal("fetch", request);
  try {
    await expect(checkMetadata(origin)).resolves.toMatchObject({
      ruleset: "5.0.0",
    });
    expect(checks).toBe(2);
    expect(request).toHaveBeenCalledTimes(4);
    expect([...signals].every((signal) => signal?.aborted)).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("cold starts use bounded exponential retries", async () => {
  vi.useFakeTimers();
  const request = vi.fn(async (url: string) =>
    url.endsWith("/health")
      ? new Response(null, { status: 503 })
      : Response.json({}),
  );
  vi.stubGlobal("fetch", request);
  try {
    const failure = expect(
      checkMetadata("https://fixture.onrender.com"),
    ).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(249);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(500);
    expect(request).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(84250);
    await failure;
    expect(request).toHaveBeenCalledTimes(15);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

test("a sleeping Render service can wake after a minute without accepting HTML as metadata", async () => {
  vi.useFakeTimers();
  const started = Date.now();
  const request = vi.fn(async (url: string) => {
    if (Date.now() - started < 60000)
      return new Response("Starting", {
        headers: { "Content-Type": "text/html" },
      });
    if (url.endsWith("/health")) return Response.json({ status: "ok" });
    if (url.endsWith("/version")) return Response.json({ version: "5.0.0" });
    return Response.json({
      service: "aegrix-ai",
      name: "Skypatra.ai",
      version: "0.14.0",
      mode: "metadata-only",
    });
  });
  vi.stubGlobal("fetch", request);
  try {
    const result = checkMetadata("https://fixture.onrender.com");
    await vi.advanceTimersByTimeAsync(65000);
    await expect(result).resolves.toMatchObject({ ruleset: "5.0.0" });
    expect(
      request.mock.calls.filter(([url]) => !url.endsWith("/health")),
    ).toHaveLength(2);
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
