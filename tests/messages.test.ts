import { expect, test } from "vitest";
import { MAX_INPUT_LENGTH } from "../security/contracts";
import {
  auditEventSchema,
  inspectMessageSchema,
  isExtensionPageSender,
  messageSchema,
  restorePreferences,
} from "../extension/src/messages";

test("recognizes only strict supported messages", () => {
  expect(
    messageSchema.safeParse({ type: "preferences.audit", enabled: true })
      .success,
  ).toBe(true);
  expect(
    messageSchema.safeParse({ type: "preferences.audit", enabled: "true" })
      .success,
  ).toBe(false);
  expect(
    messageSchema.safeParse({
      type: "preferences.category",
      category: "email",
      enabled: true,
    }).success,
  ).toBe(true);
  expect(
    messageSchema.safeParse({ type: "preferences.get", text: "SYNTHETIC" })
      .success,
  ).toBe(false);
  expect(messageSchema.safeParse({ type: "inspect" }).success).toBe(false);
});

test("only accepts consistent, metadata-only audit events", () => {
  const summary = { risk: "high", matchCount: 2 };
  const event = { id: 1, timestamp: 10, summary };
  expect(auditEventSchema.safeParse(event).success).toBe(true);
  expect(
    auditEventSchema.safeParse({ ...event, raw: "SYNTHETIC" }).success,
  ).toBe(false);
  expect(
    messageSchema.safeParse({
      type: "audit.record",
      summary: { ...summary, text: "SYNTHETIC" },
    }).success,
  ).toBe(false);
  expect(
    messageSchema.safeParse({
      type: "audit.record",
      summary: { risk: "none", matchCount: 2 },
    }).success,
  ).toBe(false);
});

test("validates the dedicated-worker message", () => {
  const request = { text: "", policy: { enabledCategories: ["email"] } };
  expect(inspectMessageSchema.safeParse(request).success).toBe(true);
  expect(
    inspectMessageSchema.safeParse({
      ...request,
      text: "x".repeat(MAX_INPUT_LENGTH + 1),
    }).success,
  ).toBe(false);
  expect(
    inspectMessageSchema.safeParse({ ...request, extra: true }).success,
  ).toBe(false);
});

test("restricts messages to the trusted extension pages and top frames", () => {
  const id = "example";
  const url = "chrome-extension://example/index.html";
  expect(
    isExtensionPageSender({ id, url: `${url}#audit`, frameId: 0 }, id, [url]),
  ).toBe(true);
  expect(isExtensionPageSender({ id, url, frameId: 1 }, id, [url])).toBe(false);
  expect(
    isExtensionPageSender({ id: "other", url, frameId: 0 }, id, [url]),
  ).toBe(false);
  expect(
    isExtensionPageSender({ id, url: "https://fixture.example/" }, id, [url]),
  ).toBe(false);
});

test("migrates Phase 1 settings and keeps augmented settings strict", () => {
  const old = { auditEnabled: true, policy: { enabledCategories: ["email"] } };
  const preferences = restorePreferences(old);
  expect(preferences.auditEnabled).toBe(true);
  expect(preferences.policy.enabledCategories).toContain("email");
  expect(preferences.policy.enabledCategories).not.toContain("password");
  expect(preferences.policy.enabledCategories).toContain("iban");
  expect(restorePreferences({ ...preferences, policyVersion: 2 })).toEqual(
    preferences,
  );
  expect(
    messageSchema.safeParse({
      type: "preferences.exclude",
      ruleId: "PII-001",
      excluded: true,
    }).success,
  ).toBe(true);
  expect(
    messageSchema.safeParse({
      type: "preferences.exclude",
      ruleId: "RAW-SENSITIVE",
      excluded: true,
    }).success,
  ).toBe(false);
  expect(
    messageSchema.safeParse({
      type: "preferences.limit",
      limit: MAX_INPUT_LENGTH + 1,
    }).success,
  ).toBe(false);
  expect(
    inspectMessageSchema.safeParse({
      text: "sample",
      policy: preferences.policy,
      reviewedOccurrences: [
        {
          category: "email",
          position: { start: 0, end: 4 },
          value: "RAW-SENSITIVE",
        },
      ],
    }).success,
  ).toBe(false);
  expect(
    isExtensionPageSender(
      { id: "example", url: "chrome-extension://example/popup.html" },
      "example",
      ["chrome-extension://example/popup.html"],
    ),
  ).toBe(true);
});
