import { expect, test } from "vitest";
import { inspect } from "../security";
import {
  defaultPolicy,
  MAX_INPUT_LENGTH,
  type Policy,
} from "../security/contracts";
import { shannonEntropy } from "../security/entropy";
import { conditionSchema } from "../security/policy";
import type { DataType, RuleId } from "../security/categories";

const sample = "SyntheticQ72" + "X".repeat(24);
const stripe = "sk_test_" + sample;
const paymentCard = "4999990000032117";

const syntheticProviders: [RuleId, DataType, string, string][] = [
  ["AI-001", "openai", "sk-proj-" + sample, ""],
  ["AI-002", "anthropic", "sk-ant-api03-" + sample, ""],
  [
    "AI-003",
    "gemini",
    "AIza" + "GeminiFixture".padEnd(35, "0"),
    "GEMINI_API_KEY=",
  ],
  ["AI-004", "huggingFace", "hf_" + sample, ""],
  ["AI-005", "deepseek", "sk-" + sample, "DEEPSEEK_API_KEY="],
  ["CLOUD-001", "awsId", "ASIA" + "FIXTURE012345678", ""],
  [
    "CLOUD-002",
    "awsSecret",
    "FixtureAwsSecret0123".padEnd(40, "y"),
    "AWS_SECRET_ACCESS_KEY=",
  ],
  [
    "CLOUD-003",
    "azure",
    btoa("syntheticAzure".padEnd(64, "Z")),
    "AccountName=demo;AccountKey=",
  ],
  ["CLOUD-004", "googleCloud", "AIza" + "ExampleGoogle".padEnd(35, "X"), ""],
  [
    "CLOUD-005",
    "cloudflare",
    "FixtureCloudflare".padEnd(40, "2"),
    "CLOUDFLARE_API_TOKEN=",
  ],
  ["CLOUD-006", "googleCloud", "ya29." + sample, ""],
  ["DEV-001", "github", "ghp_" + sample, ""],
  ["DEV-002", "githubOAuth", "gho_" + sample, ""],
  ["DEV-003", "gitlab", "glpat-Fixture-Only-Test-0000000", ""],
  ["DEV-004", "npm", "npm_" + sample, ""],
  ["DEV-005", "docker", "dckr_pat_" + sample, ""],
  [
    "DEV-006",
    "docker",
    btoa("fixture:local-fixture"),
    '{"auths":{"demo.invalid":{"auth":"',
  ],
  ["PAY-001", "stripe", stripe, ""],
  ["PAY-002", "razorpayId", "rzp_test_Fixture040705X", ""],
  ["PAY-003", "razorpay", "RazorpayFixtureOnly09120", "RAZORPAY_KEY_SECRET="],
  ["PAY-004", "twilio", "abcdef".padEnd(32, "2"), "TWILIO_AUTH_TOKEN="],
  ["PAY-005", "slack", "xoxb-1234500000-1000000000-FixtureToken", ""],
];

test.each(syntheticProviders)(
  "matches packaged rule %s (%s) with masked evidence",
  (ruleId, type, value, prefix) => {
    const input = prefix + value + (ruleId === "DEV-006" ? '"}}}' : "");
    const result = inspect(input);
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      ruleId,
      ruleVersion: 1,
      sensitiveDataType: type,
      maskedEvidence: "[MASKED]",
    });
    expect(JSON.stringify(result)).not.toContain(value);
  },
);

test.each([
  "npm_example_short",
  "glpat-abcde",
  "PUBLIC_TOKEN=8THv27juK83iiM4P6fxTRZd02LV5BLD",
  "image_payload=R0lGODlhAQABAIAAAP////+AAAACH5BAE",
  "client_secret=${OAUTH_CLIENT_SECRET}",
  "auth=343a7350-a180-4abc-ff01-dcee41080117",
  "auth=b0ca8d430c7a73cbc810a17e5696680000000000",
  "pk_test_PublicStripeFormatOnly0000000",
  "example_auth=example_t1Vr8yZo996WQ1kjrn39",
  "demo provider key sk-fake",
  "Unlabeled 7sH90ZkPP9dixS52RZ9zMJ9SF3KV",
])("does not infer a recognized credential from %s", (value) => {
  expect(inspect(value).findings).toEqual([]);
});

test("computes bounded Shannon entropy and requires a qualifying context and policy", () => {
  expect(shannonEntropy("AAAA")).toBe(0);
  expect(shannonEntropy("AABC")).toBe(1.5);
  expect(shannonEntropy("ABCD")).toBe(2);
  expect(shannonEntropy("A".repeat(257))).toBeUndefined();
  expect(shannonEntropy("Ωa")).toBeUndefined();
  const input = "build_auth=9Ts72RaVq0nZ7J6Fr8uKp4XD1Wc";
  expect(inspect(input).findings[0]).toMatchObject({
    ruleId: "SEC-003",
    signal: "context",
    severity: "medium",
  });
  expect(
    inspect(input, {
      ...defaultPolicy,
      entropy: { ...defaultPolicy.entropy, minBits: 6 },
    }).matchCount,
  ).toBe(0);
  expect(
    inspect(input, {
      ...defaultPolicy,
      entropy: { ...defaultPolicy.entropy, enabled: false },
    }).matchCount,
  ).toBe(0);
});

test("covers explicit OAuth, session, SSH and database forms without exposing matched material", () => {
  const text = [
    "client_secret: OAuthSyntheticValue67890",
    "session_token: SessionSyntheticValue67890",
    "-----BEGIN OPENSSH PRIVATE KEY-----\nFIXTURE\n-----END OPENSSH PRIVATE KEY-----",
    ...["postgresql", "mysql", "mongodb", "redis"].map(
      (scheme) => `${scheme}://user:FixtureOnly@demo.invalid/store`,
    ),
  ].join("\n");
  const result = inspect(text);
  expect(result.findings.map((finding) => finding.sensitiveDataType)).toEqual([
    "oauth",
    "session",
    "ssh",
    "database",
    "database",
    "database",
    "database",
  ]);
  expect(result.risk).toBe("critical");
  expect(JSON.stringify(result)).not.toContain("FixtureOnly");
  expect(JSON.stringify(result)).not.toContain("OAuthSynthetic");
});

test("renders four deterministic redaction strategies with minimum partial disclosure", () => {
  const text = `雪: password=FixturePassQ5\nstripe=${stripe}\ncontact=fixture@demo.example\ncard: ${paymentCard}\nagain: ${stripe}`;
  expect(inspect(text).redactedText).toContain("password=[REDACTED_PASSWORD]");
  const category = inspect(text, { ...defaultPolicy, strategy: "category" });
  expect(category.redactedText).toContain("password=[PASSWORD_REDACTED]");
  expect(category.redactedText).toContain("stripe=[API_KEY_REDACTED]");
  expect(category.redactedText).toContain("card: [FINANCIAL_DATA_REDACTED]");
  const partial = inspect(text, { ...defaultPolicy, strategy: "partial" });
  expect(partial.redactedText).toContain("stripe=[REDACTED_API_KEY]");
  expect(partial.redactedText).toContain("card: [MASKED_CARD_2117]");
  expect(partial.redactedText).not.toContain("499999");
  expect(
    partial.findings.every((finding) => finding.maskedEvidence === "[MASKED]"),
  ).toBe(true);
  expect(partial.exportReview?.partial).toBe(1);
  const consistent = inspect(text, {
    ...defaultPolicy,
    strategy: "consistent",
  });
  expect(consistent.redactedText.match(/\[SENSITIVE_VALUE_2\]/g)).toHaveLength(
    2,
  );
  expect(consistent).toEqual(
    inspect(text, { ...defaultPolicy, strategy: "consistent" }),
  );
  expect(inspect(consistent.redactedText).matchCount).toBe(0);
});

test("preserves JSON and explicitly marked YAML scalar syntax, source layout and Unicode", () => {
  const json =
    '{\n  "card": 4999990000032117,\n  "note": "card: 4999990000032117, literal",\n  "secret": {"password":"FixtureOnly123"}, "emoji":"雪"\n}';
  const redacted = inspect(json).redactedText;
  expect(JSON.parse(redacted)).toEqual({
    card: "[REDACTED_CARD]",
    note: "card: [REDACTED_CARD], literal",
    secret: { password: "[REDACTED_PASSWORD]" },
    emoji: "雪",
  });
  expect(
    inspect("---\r\npassword: FixtureOnly123 # keep\r\nother: café")
      .redactedText,
  ).toBe('---\r\npassword: "[REDACTED_PASSWORD]" # keep\r\nother: café');
  expect(
    inspect('const config = { password: "FixtureOnly123" }; // keep')
      .redactedText,
  ).toBe('const config = { password: "[REDACTED_PASSWORD]" }; // keep');
});

test("chooses specific actions, guards review and warn output, and honors stricter overlapping ranges", () => {
  const policy: Policy = {
    ...defaultPolicy,
    actionRules: [
      { category: "apiKey", action: "WARN" },
      {
        category: "password",
        severity: "high",
        confidence: "moderate",
        action: "REVIEW_REQUIRED",
      },
      { ruleId: "PAY-001", sensitiveDataType: "stripe", action: "ALLOW" },
      {
        ruleId: "PAY-001",
        sensitiveDataType: "stripe",
        action: "REVIEW_REQUIRED",
      },
    ],
  };
  const result = inspect(
    `api_key=UnknownOnly0123456\npassword=FixtureOnly123\n${stripe}`,
    policy,
  );
  expect(result.findings.map(({ policyAction }) => policyAction)).toEqual([
    "WARN",
    "REVIEW_REQUIRED",
    "ALLOW",
  ]);
  expect(result.redactedText).toContain("UnknownOnly0123456");
  expect(result.redactedText).not.toContain("FixtureOnly123");
  expect(result.redactedText).toContain(stripe);
  expect(result.exportReview).toEqual({
    retained: 1,
    warned: 1,
    required: 1,
    partial: 0,
  });
  expect(
    conditionSchema.safeParse({ category: "apiKey", action: "ALLOW" }).success,
  ).toBe(false);
  expect(
    conditionSchema.safeParse(
      JSON.parse(
        '{"ruleId":"PAY-001","action":"REDACT","__proto__":{"polluted":1}}',
      ),
    ).success,
  ).toBe(false);
  const overlap = inspect(
    `postgres://user:${stripe}@demo.invalid/store`,
    policy,
  );
  expect(overlap.redactedText).toBe("[REDACTED_DATABASE]");
  expect(overlap.exportReview?.retained ?? 0).toBe(0);
});

test("bounds maliciously long near matches and returns only generic validation errors", () => {
  const text = ('potential_auth="' + "a_".repeat(150) + "\n---\n")
    .repeat(180)
    .slice(0, MAX_INPUT_LENGTH);
  const started = performance.now();
  inspect(text);
  expect(performance.now() - started).toBeLessThan(2500);
  expect(() => inspect(text + "z")).toThrow(
    /^Invalid inspection input or preferences\.$/,
  );
});
