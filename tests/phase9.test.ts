import { expect, test } from "vitest";
import {
  defaultPreferences,
  isExtensionPageSender,
  messageSchema,
  settingsFileSchema,
} from "../extension/src/messages";
import { normalizeCustomOrigin } from "../extension/src/providers/custom";
import { resolveWebsite } from "../extension/src/providers/catalog";

test("custom authorization accepts only exact public HTTPS hostnames", () => {
  expect(normalizeCustomOrigin("  CHAT.FIXTURE.EXAMPLE/ ")).toBe(
    "https://chat.fixture.example",
  );
  for (const origin of [
    "https://*.fixture.example",
    "http://chat.fixture.example",
    "https://user:mock@chat.fixture.example",
    "https://chat.fixture.example:8443",
    "https://chat.fixture.example/?host=private",
    "https://chat.fixture.example/path",
    "https://localhost",
    "https://127.0.0.1",
    "https://demo.onrender.com",
    "https://grok.com",
    "file:///tmp/example",
  ]) {
    expect(() => normalizeCustomOrigin(origin)).toThrow();
  }
  expect(
    resolveWebsite("https://chat.fixture.example/%6cogin")?.supportedPage,
  ).toBe(false);
  expect(resolveWebsite("https://poe.com/account")?.supportedPage).toBe(false);
  expect(resolveWebsite("https://m365.cloud.microsoft/chat")?.id).toBe(
    "m365copilot",
  );
});

test("Firefox extension UI sender uses the actual extension URL", () => {
  const url = "moz-extension://01234567-89ab-4cde-8fab-0123456789ab/index.html";
  const id = "skypatra@skypatra.ai";
  const sender = { id, url: url + "#settings", frameId: 0 };
  expect(
    isExtensionPageSender(
      { ...sender, origin: url.replace("/index.html", "") },
      id,
      [url],
    ),
  ).toBe(true);
  expect(
    isExtensionPageSender(
      { ...sender, origin: "moz-extension://foreign" },
      id,
      [url],
    ),
  ).toBe(false);
  expect(isExtensionPageSender({ ...sender, frameId: 1 }, id, [url])).toBe(
    false,
  );
});

test("portable settings accept preferences without trust or inspection records", () => {
  const { browser, policy, ui, mode } = defaultPreferences;
  const { ruleset, ...portablePolicy } = policy;
  const settings = {
    format: "skypatra-settings",
    version: 1,
    browser,
    policy: portablePolicy,
    ui,
    mode,
  };
  expect(settingsFileSchema.safeParse(settings).success).toBe(true);
  for (const input of [
    { ...settings, version: 2 },
    { ...settings, history: [] },
    { ...settings, backend: { endpoint: "https://fixture.onrender.com" } },
    {
      ...settings,
      localRules: { data: "x".repeat(32769), digest: "0".repeat(64) },
    },
    { ...settings, policy: { ...portablePolicy, ruleset } },
    {
      ...settings,
      browser: {
        ...browser,
        custom: [
          { origin: "https://*.example", mode: "strict", enabled: true },
        ],
      },
    },
  ]) {
    expect(
      messageSchema.safeParse({ type: "preferences.import", settings: input })
        .success,
    ).toBe(false);
  }
});
