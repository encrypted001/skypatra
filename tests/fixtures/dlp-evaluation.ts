import type { Category } from "../../security/categories";

type EvaluationFixture = {
  name: string;
  text: string;
  expected: readonly Category[];
};

// These labels express the fixture author's intent, including supported gaps.
// Values are invented, documentation-domain strings or reserved network examples.
export const evaluation: readonly EvaluationFixture[] = [
  {
    name: "international contacts",
    text: "通知: 海外窓口は +44 7700 900127. 電子メールは révision@north.example",
    expected: ["internationalPhone", "email"],
  },
  {
    name: "local contact",
    text: "Telephone no: (202) 555-0146",
    expected: ["phone"],
  },
  {
    name: "Aadhaar grouping",
    text: "Aadhaar: 3939 1752 0648",
    expected: ["aadhaar"],
  },
  { name: "tax identifier", text: "PAN=ZYXPQ8462W", expected: ["pan"] },
  {
    name: "passport field",
    text: "Passport no. Z8182679",
    expected: ["passport"],
  },
  {
    name: "licence field",
    text: "Driver license BA-06-2021-0000589",
    expected: ["drivingLicence"],
  },
  { name: "SSN field", text: "SSN: 011420788", expected: ["ssn"] },
  {
    name: "network notes",
    text: "Addresses: [2001:db8:abcd::7], 198.51.100.79.",
    expected: ["ip"],
  },
  {
    name: "debit card text",
    text: "Debit card: 5555-5500-0001-0027",
    expected: ["card"],
  },
  {
    name: "bank instructions",
    text: "Savings account=000172645901; IFSC ZYXV0A1B2C3",
    expected: ["bankAccount", "ifsc"],
  },
  {
    name: "payment handle",
    text: "VPA: newsletter+archive in prose; payment address: qa-fixture@labpay",
    expected: ["upi"],
  },
  {
    name: "German IBAN",
    text: "IBAN: DE13 0000 0000 0000 0123 45",
    expected: ["iban"],
  },
  { name: "BIC field", text: "SWIFT code: FIKTDEQ1ZZZ", expected: ["bic"] },
  {
    name: "configuration",
    text: 'metrics_secret = example\nexport LOG_SINK_SECRET="fixture-α79#"\npostgresql://demo:placeholder@db.test/sandbox',
    expected: ["envSecret", "database"],
  },
  {
    name: "authorization header",
    text: "Authorization: Negotiate ZmljdHVyZS1vbmx5",
    expected: ["authorization"],
  },
  {
    name: "JSON password and URL",
    text: '{"password":"Fixture goes here","link":"https://mail.test/help"}',
    expected: ["password"],
  },
  {
    name: "provider key candidate",
    text: "api_key = documented-fixture-A17",
    expected: ["apiKey"],
  },
  {
    name: "token assignment",
    text: "auth_token=simulated-tk-scope42",
    expected: ["accessToken"],
  },
  {
    name: "key block",
    text: "-----BEGIN EC PRIVATE KEY-----\nFIXTURE LINE\n-----END EC PRIVATE KEY-----",
    expected: ["privateKey"],
  },
  {
    name: "short signed JWT shape",
    text: "eyJhbGciOiJIUzI1NiJ9.eyJkZW1vIjp0cnVlfQ.c2ltdWxhdGVk",
    expected: ["jwt"],
  },
  {
    name: "reserved SSN ranges",
    text: "SSN: 666-19-7777; SSN: 044-00-5050",
    expected: [],
  },
  {
    name: "failed checksums",
    text: "Aadhaar 3939 1752 0649; card number 5555 5500 0001 0026; IBAN GB03ZZZZ00000000000123",
    expected: [],
  },
  {
    name: "version fields",
    text: "version: 18.22.34.44; release: 12.5.1.2",
    expected: [],
  },
  {
    name: "IDs with no payment context",
    text: "Order: 1005830090; invoice: 974638219; warehouse unit GB12ABCD1",
    expected: [],
  },
  {
    name: "common placeholders",
    text: "password=${DLP_PASSWORD}; api_key='your_org_api_key_here'; access_token=changeme",
    expected: [],
  },
  {
    name: "public certificate marker",
    text: "-----BEGIN CERTIFICATE-----\nSIMULATION\n-----END CERTIFICATE-----",
    expected: [],
  },
  {
    name: "inline examples",
    text: "The example uses password=lowercase as a grammar label.",
    expected: [],
  },
  {
    name: "IPv4-looking notation",
    text: "The table's dotted rubric is 21.3.13.8.",
    expected: [],
  },
  {
    name: "unlabeled passport",
    text: "The identifier to withhold is L8413097.",
    expected: ["passport"],
  },
  {
    name: "unstructured password",
    text: "The credential to withhold is OnlySynthetic!1098",
    expected: ["password"],
  },
  {
    name: "legacy tax fixture with lowercase PAN",
    text: "pan zyxpq8462w",
    expected: ["pan"],
  },
  { name: "empty submission", text: "", expected: [] },
] as const;

export const adversarial = (length: number) =>
  [
    `password="${"\\\\".repeat(120)}\n`,
    `api_key=your_${"_".repeat(128)}almosthereX\n`,
    `x@${"a-".repeat(32)}.${"segment.".repeat(10)}000\n`,
    `eyJ${"A".repeat(1000)}.${"B".repeat(1000)}.\n`,
    "::::::: ::::::::: 11111111111111111111111111 +9999-999-999-999-9999\n",
  ]
    .join("")
    .repeat(length)
    .slice(0, 32_768);
