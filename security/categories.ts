import { secretLabels, secretRuleLabels } from "./secret-catalog";

export const categoryDetails = {
  sourceCode: [
    "personal",
    "Proprietary source code",
    "Source excerpts with a proprietary or internal-use header.",
  ],
  confidential: [
    "personal",
    "Confidential company information",
    "Labeled internal records and restricted business information.",
  ],
  apiKey: [
    "technical",
    "API key",
    "Recognizable key formats and credential assignments.",
  ],
  password: [
    "technical",
    "Password",
    "Common password assignments in text and configuration.",
  ],
  accessToken: [
    "technical",
    "Access token",
    "Selected token formats, Bearer values, and labeled tokens.",
  ],
  email: ["personal", "Email address", "Conventional email address syntax."],
  privateKey: [
    "technical",
    "Private key",
    "PEM private-key headers and blocks.",
  ],
  phone: [
    "personal",
    "Mobile or local phone number",
    "Ten-digit numbers with nearby phone context.",
  ],
  internationalPhone: [
    "personal",
    "International phone number",
    "Plus-prefixed numbers of plausible international length.",
  ],
  aadhaar: [
    "personal",
    "Aadhaar candidate",
    "Indian identity numbers with a valid Verhoeff checksum.",
  ],
  pan: [
    "personal",
    "Indian PAN candidate",
    "Structure and recognized holder-type character.",
  ],
  passport: [
    "personal",
    "Passport candidate",
    "Labeled alphanumeric identifiers, including Indian-style numbers.",
  ],
  drivingLicence: [
    "personal",
    "Driving licence candidate",
    "Labeled licence identifiers, including Indian-style numbers.",
  ],
  ssn: [
    "personal",
    "US Social Security number candidate",
    "Segment and reserved-range checks.",
  ],
  ip: [
    "personal",
    "IP address",
    "IPv4 and IPv6 syntax, including local addresses.",
  ],
  card: [
    "financial",
    "Payment card candidate",
    "Supported card lengths and Luhn checks for credit or debit candidates.",
  ],
  bankAccount: [
    "financial",
    "Indian bank account candidate",
    "Nine to eighteen digits with bank-account context.",
  ],
  ifsc: ["financial", "IFSC code", "Indian bank branch code syntax."],
  upi: [
    "financial",
    "UPI ID",
    "Payment handles with UPI context or a recognized suffix.",
  ],
  iban: [
    "financial",
    "IBAN candidate",
    "Selected country formats and MOD-97 checksum.",
  ],
  bic: ["financial", "SWIFT/BIC code", "Labeled 8- or 11-character codes."],
  database: [
    "technical",
    "Database connection string",
    "Supported database URI schemes.",
  ],
  authorization: [
    "technical",
    "Authorization header",
    "Authorization assignments such as Basic or Digest.",
  ],
  jwt: [
    "technical",
    "JWT candidate",
    "Three-part tokens with a JSON JOSE header and claims.",
  ],
  envSecret: [
    "technical",
    "Environment variable secret",
    "Assignments to selected secret-like variable names.",
  ],
} as const;

export type Category = keyof typeof categoryDetails;
export const categories = Object.keys(categoryDetails) as Category[];
export type Domain = (typeof categoryDetails)[Category][0];
export const domainLabels: Record<Domain, string> = {
  personal: "Personal information",
  financial: "Financial information",
  technical: "Technical credentials",
};
export const domains = ["personal", "financial", "technical"] as const;

export const placeholders = Object.fromEntries(
  categories.map((category) => [
    category,
    `[REDACTED_${category.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}]`,
  ]),
) as Record<Category, string>;

export const sensitiveDataLabels = {
  ...secretLabels,
  creditCard: "Credit card candidate",
  debitCard: "Debit card candidate",
} as const;

export const ruleLabels = {
  ...secretRuleLabels,
  "SEC-004": "Local credential signature",
  "BIZ-002": "Proprietary source excerpt",
  "BIZ-001": "Confidential business record",
  "KEY-001": "Labeled API key",
  "KEY-002": "Recognized API key prefix",
  "PWD-001": "Password assignment",
  "TOK-001": "Bearer or labeled token",
  "TOK-002": "Recognized access token prefix",
  "PII-001": "Email address",
  "PEM-001": "Private key block",
  "TEL-001": "Contextual local phone",
  "TEL-002": "International phone",
  "ID-001": "Aadhaar checksum",
  "ID-002": "Indian PAN format",
  "ID-003": "Contextual passport",
  "ID-004": "Contextual driving licence",
  "ID-005": "US Social Security number",
  "NET-001": "IPv4 address",
  "NET-002": "IPv6 address",
  "FIN-001": "Payment card checksum",
  "FIN-002": "Contextual bank account",
  "FIN-003": "IFSC format",
  "FIN-004": "UPI payment handle",
  "FIN-005": "IBAN structure and checksum",
  "FIN-006": "Contextual SWIFT/BIC",
  "DB-001": "Database URI",
  "AUTH-001": "Authorization header",
  "JWT-001": "JWT structure",
  "ENV-001": "Environment secret",
} as const;
export type RuleId = keyof typeof ruleLabels;
export const ruleIds = Object.keys(ruleLabels) as RuleId[];

export type DataType = Category | keyof typeof sensitiveDataLabels;
export const dataTypes = [
  ...categories,
  ...Object.keys(sensitiveDataLabels),
] as DataType[];
export function dataTypeLabel(type: DataType) {
  return type in categoryDetails
    ? categoryDetails[type as Category][1]
    : sensitiveDataLabels[type as keyof typeof sensitiveDataLabels];
}
