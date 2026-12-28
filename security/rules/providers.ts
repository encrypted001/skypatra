import type { RuleId } from "../categories";
import type { Finding, Severity } from "../contracts";
import { secretLabels } from "../secret-catalog";
import { capture, format, suspected, type Rule } from "./types";

type Credential = keyof typeof secretLabels;
type ProviderDefinition = {
  id: RuleId;
  type: Credential;
  pattern: RegExp;
  category?: "apiKey" | "accessToken" | "authorization";
  severity?: Severity;
  contextual?: boolean;
  priority?: number;
  accepts?: (value: string) => boolean;
};

// These expressions are assembled exclusively from packaged literals.
function labeled(names: RegExp, value: RegExp) {
  return new RegExp(
    String.raw`(?<![\p{L}\p{N}_])(?:${names.source})["']?[ \t]*[:=][ \t]*["']?(?<value>${value.source})(?![\p{L}\p{N}_./+=-])`,
    "dgiu",
  );
}

const opaque = /[A-Za-z0-9_~+/.=-]{16,128}/;
const providerDefinitions = [
  {
    id: "AI-001",
    type: "openai",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>sk-(?:proj|svcacct)-[A-Za-z0-9_-]{24,240})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "AI-002",
    type: "anthropic",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>sk-ant-(?:api|admin)[0-9]{2}-[A-Za-z0-9_-]{24,200})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "AI-003",
    type: "gemini",
    pattern: labeled(/(?:GOOGLE_)?GEMINI_API_KEY/, /AIza[A-Za-z0-9_-]{35}/),
    contextual: true,
    priority: 18,
  },
  {
    id: "AI-004",
    type: "huggingFace",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>hf_[A-Za-z0-9]{30,80})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "AI-005",
    type: "deepseek",
    pattern: labeled(/DEEPSEEK_API_KEY/, /sk-[A-Za-z0-9_-]{20,96}/),
    contextual: true,
  },
  {
    id: "CLOUD-001",
    type: "awsId",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>(?:AKIA|ASIA)[A-Z0-9]{16})(?![\p{L}\p{N}_-])/dgu,
    severity: "low",
  },
  {
    id: "CLOUD-002",
    type: "awsSecret",
    pattern: labeled(/AWS_SECRET_ACCESS_KEY/, /[A-Za-z0-9+/]{40}/),
    contextual: true,
  },
  {
    id: "CLOUD-003",
    type: "azure",
    pattern: labeled(
      /AZURE_STORAGE_(?:ACCOUNT_)?KEY|AccountKey/,
      /[A-Za-z0-9+/]{86}==/,
    ),
    contextual: true,
  },
  {
    id: "CLOUD-004",
    type: "googleCloud",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>AIza[A-Za-z0-9_-]{35})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "CLOUD-005",
    type: "cloudflare",
    pattern: labeled(/(?:CLOUDFLARE|CF)_API_TOKEN/, /[A-Za-z0-9_-]{30,96}/),
    contextual: true,
  },
  {
    id: "CLOUD-006",
    type: "googleCloud",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>ya29\.[A-Za-z0-9_-]{30,240})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "DEV-001",
    type: "github",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,128})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "DEV-002",
    type: "githubOAuth",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>gh[ousr]_[A-Za-z0-9]{36,160})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "DEV-003",
    type: "gitlab",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>glpat-[A-Za-z0-9_-]{20,64})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "DEV-004",
    type: "npm",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>npm_[A-Za-z0-9]{36})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "DEV-005",
    type: "docker",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>dckr_pat_[A-Za-z0-9_-]{24,128})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "DEV-006",
    type: "docker",
    category: "authorization",
    pattern: labeled(/auth/, /[A-Za-z0-9+/]{8,256}={0,2}/),
    contextual: true,
    accepts: dockerAuth,
  },
  {
    id: "PAY-001",
    type: "stripe",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>(?:(?:sk|rk)_(?:live|test)_|whsec_)[A-Za-z0-9_-]{16,180})(?![\p{L}\p{N}_-])/dgu,
  },
  {
    id: "PAY-002",
    type: "razorpayId",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>rzp_(?:live|test)_[A-Za-z0-9]{14})(?![\p{L}\p{N}_-])/dgu,
    severity: "low",
  },
  {
    id: "PAY-003",
    type: "razorpay",
    pattern: labeled(/RAZORPAY_KEY_SECRET/, opaque),
    contextual: true,
  },
  {
    id: "PAY-004",
    type: "twilio",
    pattern: labeled(/TWILIO_AUTH_TOKEN|TWILIO_API_SECRET/, /[a-f0-9]{32}/),
    contextual: true,
  },
  {
    id: "PAY-005",
    type: "slack",
    category: "accessToken",
    pattern:
      /(?<![\p{L}\p{N}_-])(?<value>xox[baprs]-[A-Za-z0-9-]{14,220})(?![\p{L}\p{N}_-])/dgu,
  },
] satisfies readonly ProviderDefinition[];

function dockerAuth(value: string) {
  try {
    const decoded = atob(value);
    const separator = decoded.indexOf(":");
    return (
      separator > 0 &&
      separator < decoded.length - 1 &&
      [...decoded].every((character) => character.charCodeAt(0) >= 32)
    );
  } catch {
    return false;
  }
}

function providerRule(definition: ProviderDefinition): Rule {
  const { id, type, pattern, contextual, accepts } = definition;
  const identify = definition.severity === "low";
  const label = secretLabels[type];
  return {
    id,
    version: 1,
    category: definition.category ?? "apiKey",
    severity: definition.severity ?? (contextual ? "high" : "critical"),
    priority: definition.priority ?? 16,
    matches: capture(pattern),
    assess(value, context): ReturnType<Rule["assess"]> {
      if (
        accepts &&
        (!accepts(value) || !context.precededBy(/["']auths["'][ \t\r\n]*:/i))
      )
        return;
      return {
        ...(contextual ? suspected : format),
        sensitiveDataType: type as Finding["sensitiveDataType"],
        signal: contextual ? "context" : "format",
      };
    },
    explanation: contextual
      ? `The value matches the local shape and label for ${label}.`
      : `The value matches a packaged format for ${label}.`,
    action: identify
      ? "Review whether the identifier belongs in shared text."
      : "Remove the credential before sharing. Rotate it through the issuing service if it was exposed.",
  };
}

export const providerRules = providerDefinitions.map(providerRule);

export const assignmentRules: readonly Rule[] = [
  {
    id: "SEC-001",
    category: "envSecret",
    severity: "high",
    priority: 8,
    matches: capture(
      labeled(/(?:OAUTH_|OIDC_)?CLIENT[_ -]?SECRET|OAUTH[_ -]?TOKEN/, opaque),
    ),
    assess: () => ({
      ...suspected,
      sensitiveDataType: "oauth",
      signal: "context",
    }),
    explanation:
      "An OAuth token or client-secret label precedes a plausible credential.",
    action: "Remove the credential before sharing.",
  },
  {
    id: "SEC-002",
    category: "accessToken",
    severity: "high",
    priority: 8,
    matches: capture(
      labeled(/SESSION[_ -]?(?:TOKEN|SECRET|COOKIE)|CONNECT\.SID/, opaque),
    ),
    assess: () => ({
      ...suspected,
      sensitiveDataType: "session",
      signal: "context",
    }),
    explanation:
      "A session label precedes a value with a plausible token shape.",
    action:
      "Remove the session value. Revoke the session if the value was exposed.",
  },
];
