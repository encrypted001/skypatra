import { expect, test } from "vitest";
import { defaultPolicy } from "../security/contracts";
import { messageSchema, restorePreferences } from "../extension/src/messages";
import {
  providerFor,
  providerIds,
  providers,
} from "../extension/src/providers/catalog";
import { authorizedProvider } from "../extension/src/providers/broker";
import { fromContent } from "../extension/src/providers/protocol";

test.each(providerIds)(
  "recognizes only the official %s origin and supported routes",
  (provider) => {
    const { origin } = providers[provider];
    expect(providerFor(`${origin}/`)?.id).toBe(provider);
    expect(providerFor(`${origin}/account/login`)).toEqual({
      id: provider,
      supportedPage: false,
    });
    expect(providerFor(`${origin}.fixture.example/`)).toBeUndefined();
    expect(providerFor(origin.replace("https:", "http:"))).toBeUndefined();
    expect(providerFor(`${origin}:8443/`)).toBeUndefined();
    expect(providerFor(`${origin}/?#https://example.invalid`)?.id).toBe(
      provider,
    );
  },
);

test("rejects iframe, cross-origin, forged, and stale non-chat senders", () => {
  const origin = providers.chatgpt.origin;
  const sender = {
    id: "extension-id",
    url: `${origin}/c/synthetic`,
    origin,
    frameId: 0,
    documentId: "fixture-document",
    tab: { id: 12 },
  };
  expect(authorizedProvider(sender, "extension-id")).toBe("chatgpt");
  for (const change of [
    { frameId: 1 },
    { frameId: undefined },
    { documentId: undefined },
    { origin: "null" },
    { origin: providers.claude.origin },
    { id: "unknown" },
    { tab: undefined },
    { url: `${origin}/account/login` },
  ])
    expect(
      authorizedProvider({ ...sender, ...change }, "extension-id"),
    ).toBeUndefined();
});

test("rejects input sizes, policy spoofing, raw metadata and unknown providers", () => {
  expect(
    fromContent.safeParse({ type: "browser.scan", text: "Harmless example" })
      .success,
  ).toBe(true);
  for (const input of [
    { type: "browser.scan", text: "" },
    { type: "browser.scan", text: "z".repeat(32_769) },
    { type: "browser.scan", text: "fixture", policy: defaultPolicy },
    { type: "browser.scan", text: ["fixture"] },
    { type: "browser.redacted", token: "fixture" },
    { type: "browser.config", provider: "chatgpt" },
  ])
    expect(fromContent.safeParse(input).success).toBe(false);
  expect(
    messageSchema.safeParse({
      type: "browser.site",
      provider: "all",
      enabled: true,
    }).success,
  ).toBe(false);
  expect(
    messageSchema.safeParse({
      type: "audit.record",
      summary: {
        risk: "none",
        matchCount: 0,
        browser: {
          provider: "chatgpt",
          canceledIntent: true,
          redactedCount: 0,
        },
      },
    }).success,
  ).toBe(false);
});

test("Phase 4 stored settings migrate with no automatic website authorization", () => {
  const restored = restorePreferences({
    policyVersion: 4,
    auditEnabled: true,
    policy: defaultPolicy,
  });
  expect(restored.policy).toEqual(defaultPolicy);
  expect(restored.auditEnabled).toBe(true);
  expect(restored.browser).toEqual({
    automatic: false,
    sites: [],
    secrets: true,
    personal: true,
    prompts: true,
  });
});
