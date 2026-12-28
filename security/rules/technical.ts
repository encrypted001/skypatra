import { hasNonSecretLabel } from "../context";
import { jwt } from "../formats";
import { capture, format, suspected, type Rule } from "./types";

const privateMarker = /-----BEGIN ((?:[A-Z0-9]{1,24} ){0,4}PRIVATE KEY)-----/g;

function* privateKeys(text: string) {
  let cursor = 0;
  for (const marker of text.matchAll(privateMarker)) {
    if (marker.index < cursor) continue;
    const closing = `-----END ${marker[1]}-----`;
    const end = text.indexOf(closing, marker.index + marker[0].length);
    cursor = end < 0 ? text.length : end + closing.length;
    yield { start: marker.index, end: cursor };
    if (end < 0) return;
  }
}

function withPasswordDisclosures(
  assignments: Rule["matches"],
): Rule["matches"] {
  return function* (text) {
    yield* assignments(text);
    // Require an explicit disclosure and a password-like value in ordinary prose.
    for (const match of text.matchAll(
      /\b(?:my|our|the) password is[ \t]+(?<value>[^\s<>"',;{}[\]]{8,128})(?=$|[\s,;])/dgi,
    )) {
      const value = match.groups!.value!;
      if (
        /[a-z]/i.test(value) &&
        /\d/.test(value) &&
        /[^a-z0-9.]/i.test(value)
      ) {
        const [start, end] = match.indices!.groups!.value!;
        yield { start, end };
      }
    }
  };
}

function withUrlTokens(assignments: Rule["matches"]): Rule["matches"] {
  return function* (text) {
    yield* assignments(text);
    // Decode only parameter names. Positions must refer to the original text
    // so percent escapes and surrounding URL content remain intact.
    for (const url of text.matchAll(/https?:\/\/[^\s<>"'`]+/gi)) {
      for (const pair of url[0].matchAll(/[?#&]([^?#&=]+)=([^&#\s]+)/g)) {
        let name: string;
        try {
          name = decodeURIComponent(pair[1]!).toLowerCase();
        } catch {
          continue;
        }
        if (!/^(?:(?:access|refresh|auth|id)[_-]?)?token$/.test(name)) continue;
        const end = url.index + pair.index + pair[0].length;
        yield { start: end - pair[2]!.length, end };
      }
    }
  };
}

export const technicalRules: readonly Rule[] = [
  {
    id: "KEY-001",
    category: "apiKey",
    severity: "high",
    matches: capture(
      /\bapi[_ -]?key\b["']?[ \t]*[:=][ \t]*(?:(?<reference>\$\{[\w.:-]+\}|\{\{[ \t]*[\w.-]+[ \t]*\}\})(?=$|[\s,;\]}])|"(?<double>(?:\\[^\r\n]|[^"\\\r\n])+)"|'(?<single>(?:\\[^\r\n]|[^'\\\r\n])+)'|(?<value>[^\s<>"',;{}[\]]{8,}))/dgi,
    ),
    assess: () => suspected,
    explanation: "A value follows an API key label.",
    action:
      "Remove the key before sharing. Rotate it if it has already been exposed.",
  },
  {
    id: "KEY-002",
    category: "apiKey",
    severity: "high",
    priority: 2,
    matches: capture(
      /(?<![\p{L}\p{N}_-])(?<value>sk-[A-Za-z0-9_-]{24,256})(?![\p{L}\p{N}_-])/dgu,
    ),
    assess: () => format,
    explanation: "The value resembles a recognized API key format.",
    action:
      "Remove the key before sharing. Rotate it if it has already been exposed.",
  },
  {
    id: "PWD-001",
    category: "password",
    severity: "high",
    priority: 3,
    matches: withPasswordDisclosures(
      capture(
        /\b(?:password|passwd|pwd)\b["']?[ \t]*[:=][ \t]*(?:(?<reference>\$\{[\w.:-]+\}|\{\{[ \t]*[\w.-]+[ \t]*\}\})(?=$|[\s,;\]}])|"(?<double>(?:\\[^\r\n]|[^"\\\r\n])+)"|'(?<single>(?:\\[^\r\n]|[^'\\\r\n])+)'|(?<value>[^\s<>"',;{}[\]]+))/dgi,
      ),
    ),
    assess: (value, ctx) =>
      /^(?:uppercase|lowercase)$/i.test(value) &&
      ctx.followedBy(/^\s+as a (?:grammar|documentation) label\b/i)
        ? undefined
        : suspected,
    explanation:
      "A value follows a password assignment or an explicit password disclosure.",
    action:
      "Remove the password before sharing. Change it if it has already been exposed.",
  },
  {
    id: "TOK-001",
    category: "accessToken",
    severity: "high",
    matches: withUrlTokens(
      capture(
        /(?:\b(?:access[_ -]?token|auth[_ -]?token|refresh[_ -]?token)\b["']?[ \t]*[:=][ \t]*|\bbearer[ \t]+)(?:(?<reference>\$\{[\w.:-]+\}|\{\{[ \t]*[\w.-]+[ \t]*\}\})(?=$|[\s,;\]}])|"(?<double>(?:\\[^\r\n]|[^"\\\r\n])+)"|'(?<single>(?:\\[^\r\n]|[^'\\\r\n])+)'|(?<value>[^\s<>"',;{}[\]]{12,}))/dgi,
      ),
    ),
    assess: (_value, ctx) =>
      ctx.precededBy(/\bauthorization\s*:\s*bearer[ \t]+$/i)
        ? { ...suspected, severity: "critical" }
        : suspected,
    explanation: "A value follows a token assignment or Bearer scheme.",
    action:
      "Remove the token before sharing. Revoke it if it has already been exposed.",
  },
  {
    id: "TOK-002",
    category: "accessToken",
    severity: "critical",
    priority: 2,
    matches: capture(
      /(?<![\p{L}\p{N}_])(?<value>gh[pousr]_[A-Za-z0-9]{30,256}|github_pat_[A-Za-z0-9_]{40,256})(?![\p{L}\p{N}_-])/dgu,
    ),
    assess: () => format,
    explanation: "The value resembles a recognized access-token format.",
    action:
      "Remove the token before sharing. Revoke it if it has already been exposed.",
  },
  {
    id: "PEM-001",
    category: "privateKey",
    severity: "critical",
    priority: 5,
    matches: privateKeys,
    assess: (value) => {
      const label = value.matchAll(privateMarker).next().value?.[1];
      return {
        ...(label && value.endsWith(`-----END ${label}-----`)
          ? format
          : suspected),
        ...(label?.includes("OPENSSH")
          ? { sensitiveDataType: "ssh" as const }
          : {}),
      };
    },
    explanation: "The text contains a private-key header or block.",
    action:
      "Remove the key material. Replace the key if it has already been exposed.",
  },
  {
    id: "DB-001",
    category: "database",
    severity: "high",
    priority: 4,
    matches: capture(
      /(?<![\p{L}\p{N}_-])(?<value>(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis(?:s)?|amqps?|mssql|sqlserver)(?:\+[a-z][a-z0-9_]{0,19})?:\/\/[^\s<>"'`]+)/dgiu,
    ),
    assess: (value) => {
      try {
        const url = new URL(value);
        if (url.hostname && (url.username || url.password)) return format;
      } catch {
        // Keep malformed connection strings as suspected candidates.
      }
      return { ...suspected, severity: "high" };
    },
    explanation:
      "The URI uses a supported database or connection scheme and may carry credentials.",
    action: "Remove the connection string. Rotate exposed login material.",
  },
  {
    id: "AUTH-001",
    category: "authorization",
    severity: "critical",
    priority: 3,
    matches: capture(
      /\b(?:proxy-)?authorization["']?[ \t]*[:=][ \t]*["']?(?:basic[ \t]+(?<value>[A-Za-z0-9+/]{4,}={0,2})(?![A-Za-z0-9+/=])|(?:digest|negotiate)[ \t]+(?<double>[^\r\n]+)|(?<single>(?!bearer\b)[A-Za-z0-9_-]{12,}))(?![\w-])/dgi,
    ),
    assess: () => suspected,
    explanation:
      "An authorization header contains material that may grant access.",
    action: "Remove the header value and rotate credentials if it was exposed.",
  },
  {
    id: "JWT-001",
    category: "jwt",
    severity: "critical",
    priority: 4,
    matches: capture(
      /(?<![\p{L}\p{N}_.-])(?<value>eyJ[A-Za-z0-9_-]{3,1021}\.[A-Za-z0-9_-]{3,8192}\.[A-Za-z0-9_-]{4,8192})(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}_-])/dgu,
    ),
    assess: (value) => (jwt(value) ? format : undefined),
    explanation:
      "The token has three Base64URL segments and JSON header and claims objects.",
    action:
      "Remove the token. Revoke or expire it through the issuer if it was exposed.",
  },
  {
    id: "ENV-001",
    category: "envSecret",
    severity: "high",
    priority: 1,
    matches: capture(
      /(?<![\p{L}\p{N}_])(?:[A-Z][A-Z0-9_]{0,63}_)?(?:PASSWORD|PASSWD|SECRET(?:_KEY)?|API_KEY|ACCESS_TOKEN|AUTH_TOKEN|TOKEN|CREDENTIALS?|PRIVATE_KEY)(?:_SECRET)?["']?[ \t]*=[ \t]*(?:(?<reference>\$\{[\w.:-]+\}|\{\{[ \t]*[\w.-]+[ \t]*\}\})(?=$|[\s,;\]}])|"(?<double>(?:\\[^\r\n]|[^"\\\r\n])+)"|'(?<single>(?:\\[^\r\n]|[^'\\\r\n])+)'|(?<value>[^\s<>"',;{}[\]]+))/dgu,
    ),
    assess: (_value, ctx) =>
      hasNonSecretLabel(ctx) ||
      ctx.precededBy(
        /(?:^|[^\w])(?:API_KEY|PASSWORD|PASSWD|ACCESS_TOKEN|AUTH_TOKEN)["']?[ \t]*=[ \t]*["']?$/,
      )
        ? undefined
        : suspected,
    explanation:
      "A value is assigned to an environment variable with a secret-like name.",
    action:
      "Remove the assignment or replace its value with a runtime secret reference.",
  },
];
