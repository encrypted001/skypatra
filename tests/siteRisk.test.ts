import { expect, test, vi } from "vitest";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { verifyUpdateData } from "../security/intelligence";
import {
  normalizeHost,
  scoreSite,
  shouldWarnSite,
  suggestUrlReview,
  urlSignals,
} from "../security/siteRisk";
import {
  activeEntries,
  emptyDatabase,
  restoreDatabase,
  updateDatabase,
} from "../extension/src/siteDatabase";
import { fetchThreats } from "../extension/src/backend/status";

test("domain boundaries, spelling and Unicode are evaluated locally", () => {
  for (const [host, expected] of [
    ["accounts.google.com", []],
    ["google.com.example", ["brand"]],
    ["gogle.example", ["typo"]],
    ["paypa1.example", ["typo"]],
    ["p\u0430ypal.example", ["disguised", "homograph"]],
    ["münchen.example", ["disguised"]],
    ["github.io", []],
  ] as const)
    expect(urlSignals(new URL("https://" + host))).toEqual(expected);
  expect(
    urlSignals(new URL("https://example.org/path%2Flogin?secret=fixture")),
  ).toEqual(["encoded"]);
  expect(normalizeHost(" EXAMPLE.ORG. ")).toBe("example.org");
  expect(normalizeHost("fa\u00df.example\u3002")).toBe("xn--fa-hia.example");
  for (const host of [
    "https://example.org",
    "example.org/path",
    "user@example.org",
    "bad..example",
    "*.example.org",
  ])
    expect(() => normalizeHost(host)).toThrow();
});

test("HTTPS warnings use concrete corroboration and keep benign sign-in paths quiet", () => {
  for (const [address, signals] of [
    ["https://gogle.co.uk/%6cogin.php", ["typo", "credentialPath"]],
    ["https://gogle.co.uk/%4Cogin.php", ["typo", "credentialPath"]],
    ["https://paypal.com@fixture.example/", ["disguised", "brand"]],
    ["https://github.github.io/sign-in", ["brand", "credentialPath"]],
    ["https://apple.p\u0430ypal.example/", ["disguised", "homograph"]],
  ] as const) {
    const evidence = urlSignals(new URL(address));
    expect(evidence).toEqual(signals);
    expect(shouldWarnSite(scoreSite(evidence))).toBe(true);
    expect(shouldWarnSite(scoreSite(evidence, true))).toBe(false);
  }
  for (const address of [
    "https://accounts.google.co.uk/login",
    "https://shop.fixture.example/login",
    "https://gogle.co.uk/catalog?return=/login",
    "https://gogle.co.uk/logins",
    "https://gogle.co.uk/invalid%ZZ/log%ZZin",
  ])
    expect(shouldWarnSite(scoreSite(urlSignals(new URL(address))))).toBe(false);
});

test("scores are capped and trusted hosts retain non-hostname evidence", () => {
  expect(scoreSite(["insecure", "insecure"]).score).toBe(15);
  expect(scoreSite(["brand", "login"]).level).toBe("Suspicious");
  expect(scoreSite(["brand", "login", "cleartext"]).level).toBe("Critical");
  expect(scoreSite(["listed", "brand"], true).score).toBe(90);
  expect(scoreSite(["listed", "pressure"]).score).toBe(100);
  expect(scoreSite(["brand", "cleartext"], true).score).toBe(28);
});

test("warnings distinguish corroborated signals from an active list match", () => {
  expect(shouldWarnSite(scoreSite(["homograph"]), 21)).toBe(false);
  expect(shouldWarnSite(scoreSite(["brand", "login"]), 54)).toBe(false);
  expect(shouldWarnSite(scoreSite(["brand", "login"]), 53)).toBe(true);
  expect(shouldWarnSite(scoreSite(["brand", "login"], true))).toBe(false);
  expect(shouldWarnSite(scoreSite(["listed"], true), 100)).toBe(true);
});

test("local model suggests reviewing lookalikes without changing warning policy", () => {
  const signals = urlSignals(new URL("https://google-login.example"));
  expect(suggestUrlReview(signals)).toBe(true);
  expect(shouldWarnSite(scoreSite(signals))).toBe(false);
  expect(
    suggestUrlReview(urlSignals(new URL("https://accounts.google.com"))),
  ).toBe(false);
  expect(suggestUrlReview(["insecure", "disguised", "unusual"])).toBe(false);
});

test("database accepts a newer atomic snapshot and recovers the last valid copy", () => {
  const raw = {
    version: 1,
    updated: 100,
    expires: 10000,
    entries: [
      { host: "FIXTURE.example.", category: "malware" },
      { host: "fixture.example", category: "malware" },
    ],
  };
  const state = updateDatabase(emptyDatabase, raw, "Local import", 200);
  expect(activeEntries(state, 200).size).toBe(1);
  expect(activeEntries(state, 10000).size).toBe(0);
  for (const data of [
    raw,
    { ...raw, updated: 300 },
    { ...raw, updated: 101, entries: [] },
    {
      ...raw,
      updated: 101,
      entries: [...raw.entries, { host: "fixture.example", category: "scam" }],
    },
    { ...raw, updated: 101, entries: Array(501).fill(raw.entries[0]) },
    { ...raw, updated: 101, script: "invalid" },
  ])
    expect(() => updateDatabase(state, data, "Local import", 200)).toThrow();
  const next = updateDatabase(
    state,
    { ...raw, updated: 101 },
    "Signed Render snapshot",
    200,
  );
  expect(restoreDatabase({ ...next, current: { bad: true } }).current).toEqual(
    state.current,
  );
  expect(state.current?.updated).toBe(100);
  expect(
    restoreDatabase({
      ...next,
      automatic: true,
      current: { ...next.current, source: "Render operator" },
    }),
  ).toMatchObject({ current: state.current, automatic: false });
});

test("remote data requires a valid signature under the selected public key", async () => {
  const keys = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const publicHex = (key: typeof keys.publicKey) =>
    key.export({ type: "spki", format: "der" }).subarray(-65).toString("hex");
  const data = JSON.stringify({
    version: 1,
    updated: 100,
    expires: 10000,
    entries: [],
  });
  const digest = createHash("sha256").update(data).digest("hex");
  const signature = sign("sha256", Buffer.from(data), {
    key: keys.privateKey,
    dsaEncoding: "ieee-p1363",
  }).toString("hex");
  const envelope = { data, digest, signature };
  const key = publicHex(keys.publicKey);
  const snapshot = await verifyUpdateData(envelope, key);
  const next = updateDatabase(
    emptyDatabase,
    snapshot,
    "Signed Render snapshot",
    200,
  );
  expect(next.current?.entries).toEqual([]);
  expect(() =>
    updateDatabase(next, snapshot, "Signed Render snapshot", 200),
  ).toThrow("replayed");
  await expect(verifyUpdateData({ data, digest }, key)).rejects.toThrow();
  await expect(
    verifyUpdateData({ ...envelope, data: data + " " }, key),
  ).rejects.toThrow();
  const wrongKey = publicHex(
    generateKeyPairSync("ec", { namedCurve: "prime256v1" }).publicKey,
  );
  await expect(verifyUpdateData(envelope, wrongKey)).rejects.toThrow();
});

test("feed downloads are bounded and never use a submitted destination", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json("x".repeat(65536)))
    .mockRejectedValueOnce(Error("offline"));
  vi.stubGlobal("fetch", request);
  try {
    await expect(
      fetchThreats("https://fixture.onrender.com"),
    ).rejects.toThrow();
    await expect(
      fetchThreats("https://fixture.onrender.com"),
    ).rejects.toThrow();
    await expect(
      fetchThreats("https://fixture.onrender.com/other"),
    ).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenCalledWith(
      "https://fixture.onrender.com/api/v1/reputation",
      expect.objectContaining({
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

test("only a missing reputation route falls back to the legacy signed feed", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ data: "fixture" }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", request);
  try {
    const origin = "https://fixture.onrender.com";
    await expect(fetchThreats(origin)).resolves.toEqual({ data: "fixture" });
    await expect(fetchThreats(origin)).rejects.toThrow();
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      origin + "/api/v1/reputation",
      origin + "/api/v1/threats",
      origin + "/api/v1/reputation",
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});
