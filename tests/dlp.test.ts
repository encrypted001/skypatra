import { expect, test } from "vitest";
import { inspect } from "../security";
import { placeholders, ruleIds } from "../security/categories";
import {
  defaultPolicy,
  MAX_INPUT_LENGTH,
  type Category,
} from "../security/contracts";
import { rules } from "../security/rules";
import { luhn, verhoeff, ibanMod97 } from "../security/checksums";
import { adversarial } from "./fixtures/dlp-evaluation";

test("protects explicit password disclosures without masking ordinary password guidance", () => {
  expect(inspect("My password is Fictional-Example42!").redactedText).toBe(
    "My password is [REDACTED_PASSWORD]",
  );
  for (const text of [
    "My password is confidential.",
    "The password is required.",
    "Our password is 12 characters long.",
  ])
    expect(inspect(text).findings).toEqual([]);
});

test("does not treat a checksum-valid UUID suffix as Aadhaar", () => {
  const suffix = "426614174000";
  expect(verhoeff(suffix)).toBe(true);
  expect(
    inspect("Object ID: 123e4567-e89b-12d3-a456-" + suffix).findings,
  ).toEqual([]);
  expect(inspect("Aadhaar: " + suffix).findings[0]?.category).toBe("aadhaar");
});

const development: [Category, string, string, string?][] = [
  [
    "email",
    "📨 Contact: Ana.デモ@fixture.example",
    "Ana.デモ@fixture.example",
    "format-validated",
  ],
  ["phone", "Mobile: 202-555-0115", "202-555-0115", "suspected"],
  ["phone", "mobile 99901 43210", "99901 43210"],
  ["internationalPhone", "contact +1 (202) 555-0198.", "+1 (202) 555-0198"],
  [
    "aadhaar",
    "Aadhaar no: 2748 9365 0187",
    "2748 9365 0187",
    "checksum-validated",
  ],
  ["pan", "PAN: ZZZPA9126Z", "ZZZPA9126Z", "format-validated"],
  ["passport", "passport: W7013290", "W7013290", "format-validated"],
  ["passport", "passport no. X6G8K28", "X6G8K28", "suspected"],
  [
    "drivingLicence",
    "driving licence: DL-04-2022-0000424",
    "DL-04-2022-0000424",
    "format-validated",
  ],
  ["drivingLicence", "DL number: X666-TEST", "X666-TEST", "suspected"],
  ["ssn", "SSN: 023-50-0123", "023-50-0123", "format-validated"],
  ["ip", "IP:192.0.2.42.", "192.0.2.42"],
  ["ip", "IPv6 [::ffff:203.0.113.42]", "::ffff:203.0.113.42"],
  ["ip", "Address: 2001:db8::feed.", "2001:db8::feed"],
  [
    "card",
    "credit card: 4999 9900 0003 2117",
    "4999 9900 0003 2117",
    "checksum-validated",
  ],
  ["card", "debit card: 4999990000032117", "4999990000032117"],
  ["bankAccount", "Bank account no: 000012341710", "000012341710", "suspected"],
  ["ifsc", "IFSC: zzzz012ab34", "zzzz012ab34", "format-validated"],
  ["upi", "Pay via fixture.payment@okaxis", "fixture.payment@okaxis"],
  [
    "iban",
    "Wire: GB33 ZZZZ 0000 0000 0001 23.",
    "GB33 ZZZZ 0000 0000 0001 23",
    "checksum-validated",
  ],
  ["bic", "BIC: ZZZZGB20", "ZZZZGB20", "format-validated"],
  [
    "database",
    "db=mongodb+srv://test:fixture-only@demo.invalid/stage",
    "mongodb+srv://test:fixture-only@demo.invalid/stage",
  ],
  [
    "authorization",
    "Authorization: Basic ZGxwOnN5bnRoZXRpYw==",
    "ZGxwOnN5bnRoZXRpYw==",
  ],
  [
    "jwt",
    "Bearer eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJzeW50aGV0aWMifQ.ZmFrZXNpZw",
    "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJzeW50aGV0aWMifQ.ZmFrZXNpZw",
    "format-validated",
  ],
  [
    "envSecret",
    'export MY_SERVICE_SECRET="fixtures-only:Ω50"',
    "fixtures-only:Ω50",
    "suspected",
  ],
  ["password", 'config="prod" password=uppercase', "uppercase", "suspected"],
];

test.each(development)(
  "classifies and redacts %s in %s",
  (category, input, value, validationStatus) => {
    const result = inspect(input);
    expect(result.matchCount).toBe(1);
    const first = result.findings[0];
    expect(first).toMatchObject({
      id: expect.stringMatching(/^finding-/),
      category,
      maskedEvidence: "[MASKED]",
      position: {
        start: input.indexOf(value),
        end: input.indexOf(value) + value.length,
      },
    });
    if (validationStatus)
      expect(first?.validationStatus).toBe(validationStatus);
    expect(result.redactedText).toBe(
      input.replace(value, placeholders[category]),
    );
    expect(JSON.stringify(result)).not.toContain(value);
  },
);

test("identifies user-labeled card type without inferring credit or debit from the number", () => {
  for (const [text, expected] of [
    ["credit card: 4999990000032117", "creditCard"],
    ["debit card: 4999990000032117", "debitCard"],
    ["card: 4999990000032117", "card"],
  ]) {
    expect(inspect(text).findings[0]?.sensitiveDataType).toBe(expected);
  }
});

test.each([
  "Aadhaar: 2748 9365 0188",
  "4999 9900 0003 2118",
  "bank account no: 1111111111",
  "Passport: INVALID",
  "SSN: 000-12-4726",
  "SSN: 021-10-0000",
  "Pan ABCXA3427R",
  "SWIFT ABCDEFGH99",
  "IP: 400.2.3.4",
  "IP: [1::2::3]",
  "IP: 02.3.4.5",
  "version: 1.2.3.4",
  "invoice: 2189347210",
  "GF13ZZZZ00000000000123",
  "GB34ZZZZ00000000000123",
  "+01234567890",
  "+1234567890123456",
  "invalid@handle",
  "word🙂me@example..test",
  "password=${SENSITIVE_ENV} and api_key=your_documented_access_key_here",
  "embedded XZZZPA9126ZQ and embedded 🫧яZZZPA9126Z",
])("ignores benign, ambiguous, placeholder or malformed data %s", (text) => {
  expect(inspect(text).findings).toEqual([]);
});

test("merges overlapping carrier and secret, preserves disjoint multiline positions and masks all raw values", () => {
  const text =
    'db=redis://demo:local@db.test/tree\nprivate token:\npassword="a@fixture.example"\nSSN: 023-50-0123';
  const result = inspect(text);
  expect(result.findings.map(({ category }) => category)).toEqual([
    "database",
    "password",
    "ssn",
  ]);
  expect(new Set(result.findings.map(({ id }) => id)).size).toBe(3);
  expect(result.totals).toEqual({ personal: 1, financial: 0, technical: 2 });
  expect(result.redactedText).toBe(
    'db=[REDACTED_DATABASE]\nprivate token:\npassword="[REDACTED_PASSWORD]"\nSSN: [REDACTED_SSN]',
  );
});

test("raises aggregate risk for nearby high-risk identity and payment data and honors severity overrides", () => {
  const text = "SSN: 023-50-0123\nIBAN: GB33ZZZZ00000000000123";
  expect(inspect(text).risk).toBe("critical");
  const policy = { ...defaultPolicy, severityOverrides: { ssn: "medium" } };
  expect(inspect(text, policy).risk).toBe("high");
  expect(
    inspect(text.replace("\n", "\n" + " ".repeat(170)), defaultPolicy).risk,
  ).toBe("high");
});

test("validates reviewed allowances, per-rule exclusions and local length limit", () => {
  const text = "x@fixture.example and x@fixture.example and y@fixture.example";
  const position = inspect(text).findings[0]?.position;
  const result = inspect(text, defaultPolicy, [
    { category: "email", position },
  ]);
  expect(result.matchCount).toBe(1);
  expect(result.redactedText).toBe(
    "x@fixture.example and x@fixture.example and [REDACTED_EMAIL]",
  );
  expect(
    inspect(text, { ...defaultPolicy, excludedRules: ["PII-001"] }).matchCount,
  ).toBe(0);
  expect(() =>
    inspect(text, defaultPolicy, [
      { category: "email", position: { start: 0, end: 200 } },
    ]),
  ).toThrow();
  expect(() =>
    inspect("s".repeat(1025), { ...defaultPolicy, maxInputLength: 1024 }),
  ).toThrow("configured limit");
  expect(() =>
    inspect("safe", { ...defaultPolicy, excludedRules: ["SECRET_VALUE_1234"] }),
  ).toThrow("Invalid inspection input or preferences.");
});

test("public rule IDs match the actual shipped rules and checksums match independent check vectors", () => {
  expect(rules.map(({ id }) => id).sort()).toEqual([...ruleIds].sort());
  expect(verhoeff("2363")).toBe(true);
  expect(verhoeff("2361")).toBe(false);
  expect(luhn("79927398713")).toBe(true);
  expect(luhn("79927398714")).toBe(false);
  expect(ibanMod97("DE13000000000000012345")).toBe(true);
});

test("bounded malformed inputs return within a broad ReDoS regression budget", () => {
  const start = performance.now();
  expect(adversarial(200)).toHaveLength(MAX_INPUT_LENGTH);
  for (let run = 0; run < 4; run++) inspect(adversarial(200));
  inspect(
    "-----BEGIN RSA PRIVATE KEY-----\n" + "x".repeat(MAX_INPUT_LENGTH - 32),
  );
  expect(performance.now() - start).toBeLessThan(2_500);
});

test("keeps malformed PEM and connection strings suspected", () => {
  const block =
    "-----BEGIN RSA PRIVATE KEY-----\nFIXTURE\n-----END EC PRIVATE KEY-----";
  const pem = inspect(block);
  expect(pem.findings[0]?.validationStatus).toBe("suspected");
  expect(pem.redactedText).toBe("[REDACTED_PRIVATE_KEY]");
  const db = inspect("postgres://fixture@");
  expect(db.findings[0]?.validationStatus).toBe("suspected");
  expect(db.redactedText).toBe("[REDACTED_DATABASE]");
  expect(inspect("passportA1234567").matchCount).toBe(0);
});
