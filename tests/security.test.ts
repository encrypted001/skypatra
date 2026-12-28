import { expect, test } from "vitest";
import { inspect } from "../security";
import { MAX_FINDINGS, MAX_INPUT_LENGTH } from "../security/contracts";
import { placeholders } from "../security/categories";

const synthetic = {
  apiKey: "api_key = synthetic_Key_123456",
  password: '"password": "Only A Synthetic Pass!"',
  accessToken: "Authorization: Bearer synthetic_token_12345678",
  email: "person@fixture.example",
  privateKey:
    "-----BEGIN PRIVATE KEY-----\nSYNTHETIC-ONLY\n-----END PRIVATE KEY-----",
};

test.each(Object.keys(synthetic) as (keyof typeof synthetic)[])(
  "detects and masks %s",
  (category) => {
    const result = inspect(synthetic[category]);
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      category,
      ruleId: expect.any(String),
      confidence: expect.stringMatching(/^(high|moderate)$/),
      severity: expect.any(String),
      maskedEvidence: "[MASKED]",
      explanation: expect.any(String),
      recommendedAction: expect.any(String),
    });
    expect(result.redactedText).toContain(placeholders[category]);
    expect(result.redactedText).not.toContain(synthetic[category]);
  },
);

test("redacts overlapping rules and preserves neighboring text", () => {
  const value = "sk_test_SYNTHETIC00000000001";
  const result = inspect(
    `prefix {"api_key":"${value}","password":"a@fixture.example"} suffix`,
  );
  expect(result.matchCount).toBe(2);
  expect(result.redactedText).toBe(
    'prefix {"api_key":"[REDACTED_API_KEY]","password":"[REDACTED_PASSWORD]"} suffix',
  );
  expect(JSON.stringify(result.findings)).not.toContain(value);
});

test("redacts an escaped quote inside a JSON password", () => {
  const original = JSON.stringify({ password: 'synthetic "quoted" value' });
  expect(inspect(original).redactedText).toBe(
    '{"password":"[REDACTED_PASSWORD]"}',
  );
});

test("redacts all matches even when display findings are capped", () => {
  const result = inspect("q@f.example ".repeat(MAX_FINDINGS + 20));
  expect(result.matchCount).toBe(MAX_FINDINGS + 20);
  expect(result.findings).toHaveLength(MAX_FINDINGS);
  expect(result.redactedText).not.toContain("@");
});

test("redacts an unterminated PEM block through end of input", () => {
  expect(
    inspect("prefix\n-----BEGIN OPENSSH PRIVATE KEY-----\nSYNTHETIC-ONLY")
      .redactedText,
  ).toBe("prefix\n[REDACTED_PRIVATE_KEY]");
});

test.each([
  "",
  "   ",
  "Look up the meeting schedule.",
  "password=changeme api_key=your_api_key_here auth_token=placeholder",
  "password required and public key: -----BEGIN PUBLIC KEY-----",
  "Reach x@localhost or see api_key = [REDACTED_API_KEY].",
  "<script>text only</script>",
])("preserves benign or empty input %j", (text) => {
  expect(inspect(text)).toEqual({
    findings: [],
    threatFindings: [],
    threatCount: 0,
    threatReview: { warned: 0, required: 0, limited: false },
    totals: { personal: 0, financial: 0, technical: 0 },
    matchCount: 0,
    risk: "none",
    assessment: {
      score: 0,
      band: "low",
      explanation: "No enabled rules matched.",
    },
    redactedText: text,
  });
});

test.each([null, 47, { text: "synthetic" }, "x".repeat(MAX_INPUT_LENGTH + 1)])(
  "rejects invalid input %#",
  (value) => expect(() => inspect(value)).toThrow(),
);

test("accepts the exact size limit", () => {
  const text = "x".repeat(MAX_INPUT_LENGTH);
  expect(inspect(text).redactedText).toBe(text);
});

test("honors validated policy and reports the highest supported risk", () => {
  const text = Object.values(synthetic).join("\n");
  expect(inspect(text).risk).toBe("critical");
  expect(inspect(text, { enabledCategories: ["email"] }).risk).toBe("medium");
  expect(inspect(text, { enabledCategories: [] }).risk).toBe("none");
  expect(() =>
    inspect(text, { enabledCategories: ["email", "email"] }),
  ).toThrow();
  expect(() => inspect(text, { enabledCategories: ["unknown"] })).toThrow();
});
