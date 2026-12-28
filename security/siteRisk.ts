import { z } from "zod";

export const weights = {
  insecure: 15,
  disguised: 12,
  unusual: 10,
  redirect: 18,
  mismatch: 23,
  login: 20,
  external: 16,
  cleartext: 28,
  script: 18,
  pressure: 24,
  brand: 33,
  typo: 32,
  homograph: 38,
  encoded: 12,
  credentialPath: 12,
  hidden: 8,
  download: 24,
  crypto: 33,
  listed: 90,
} as const;
export type Signal = keyof typeof weights;
export type Category = "phishing" | "malware" | "scam";
export const defaultSiteThreshold = 41;
export const hostname = z
  .string()
  .max(253)
  .regex(
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/u,
  );
export function normalizeHost(value: string) {
  const raw = value.trim();
  if (!raw || /[\s:/\\?#@%]/u.test(raw)) throw Error("Expected a hostname");
  return hostname.parse(canonicalHostname(new URL("https://" + raw)));
}

export function canonicalHostname(url: URL) {
  return url.hostname.replace(/\.$/u, "");
}

const brands = {
  google: ["google.com", "google.co.uk", "google.de", "google.co.in"],
  microsoft: ["microsoft.com", "microsoftonline.com", "live.com", "office.com"],
  paypal: ["paypal.com", "paypal.me"],
  apple: ["apple.com", "icloud.com"],
  github: ["github.com", "github.io"],
  openai: ["openai.com", "chatgpt.com"],
  coinbase: ["coinbase.com"],
};

const confusables = new Map<string, Set<string>>();
for (const brand of Object.keys(brands)) {
  const variants = new Set<string>();
  const substitutions: Record<string, string> = {
    a: "а",
    e: "е",
    o: "о",
    p: "р",
    c: "с",
    i: "і",
    y: "у",
    l: "ӏ",
    g: "ɡ",
  };
  for (const [index, letter] of [...brand].entries()) {
    if (!substitutions[letter]) continue;
    const variant =
      brand.slice(0, index) + substitutions[letter] + brand.slice(index + 1);
    variants.add(
      new URL("https://" + variant + ".example").hostname.split(".")[0]!,
    );
  }
  confusables.set(brand, variants);
}

const knownTwoLabelSuffixes = new Set(
  Object.values(brands)
    .flat()
    .map((domain) => domain.split("."))
    .filter((labels) => labels.length === 3)
    .map((labels) => labels.slice(1).join(".")),
);

function onBrandDomain(host: string, domains: readonly string[]) {
  return domains.some(
    (domain) =>
      host === domain ||
      (domain !== "github.io" && host.endsWith("." + domain)),
  );
}

function addressText(value: string) {
  return value
    .toLowerCase()
    .replace(/%([a-f0-9]{2})/gu, (encoded, hex: string) => {
      const decoded = String.fromCharCode(
        Number.parseInt(hex, 16),
      ).toLowerCase();
      return /[a-z0-9._-]/u.test(decoded) ? decoded : encoded;
    });
}

function oneEdit(label: string, brand: string) {
  if (Math.abs(label.length - brand.length) > 1 || label === brand)
    return false;
  let i = 0;
  while (label[i] === brand[i]) i++;
  if (label.length !== brand.length)
    return (
      label.slice(i + Number(label.length > brand.length)) ===
      brand.slice(i + Number(brand.length > label.length))
    );
  return (
    label.slice(i + 1) === brand.slice(i + 1) ||
    (label[i] === brand[i + 1] &&
      label[i + 1] === brand[i] &&
      label.slice(i + 2) === brand.slice(i + 2))
  );
}

export function urlSignals(url: URL): Signal[] {
  const signals: Signal[] = [];
  const host = canonicalHostname(url);
  const labels = host.split(".");
  if (url.protocol === "http:") signals.push("insecure");
  if (
    url.username ||
    url.password ||
    labels.some((label) => label.startsWith("xn--"))
  )
    signals.push("disguised");
  if (/^\d+\.\d+\.\d+\.\d+$|^\[/u.test(host) || labels.length > 5)
    signals.push("unusual");
  const path = url.pathname.slice(0, 2048);
  if (/%(?:25(?:2f|3a|40)|2f|5c|00|0[ad])/iu.test(path))
    signals.push("encoded");
  const names = labels.slice(
    0,
    knownTwoLabelSuffixes.has(labels.slice(-2).join(".")) ? -2 : -1,
  );
  const candidate = names.at(-1);
  const claimedHost = addressText(url.username.slice(0, 254)).replace(
    /\.$/u,
    "",
  );
  let impersonation: "brand" | "typo" | "homograph" | undefined;
  for (const [brand, domains] of Object.entries(brands)) {
    if (onBrandDomain(host, domains)) continue;
    const variants = confusables.get(brand);
    if (names.some((label) => variants?.has(label))) {
      impersonation = "homograph";
      break;
    }
    if (
      onBrandDomain(claimedHost, domains) ||
      names.some((label) => label.split("-").includes(brand))
    ) {
      impersonation = "brand";
    } else if (
      !impersonation &&
      candidate &&
      !candidate.startsWith("xn--") &&
      (oneEdit(candidate, brand) ||
        candidate.replaceAll("0", "o").replaceAll("1", "l") === brand)
    ) {
      impersonation = "typo";
    }
  }
  if (impersonation) {
    signals.push(impersonation);
    if (
      /(?:^|\/)(?:log[-_]?in|sign[-_]?in|verify[-_]account|reset[-_]password)(?:\.(?:html?|php|aspx?))?(?:\/|$)/u.test(
        addressText(path),
      )
    )
      signals.push("credentialPath");
  }
  return signals;
}

// Frozen local model from scripts/site-benchmark.ts. A positive result is
// a review suggestion for a manual page check, never a blocking decision.
export const reviewFeatures = [
  "insecure",
  "disguised",
  "unusual",
  "encoded",
  "brand",
  "typo",
  "homograph",
] as const;
export const reviewWeights = [
  -1.4022285187325458, -0.2273133007315268, -0.06366826886390684,
  -0.638104985322623, 0, 3.2475317689241114, 3.0906636180421954,
  1.8736160631954748,
] as const;

export function suggestUrlReview(signals: Signal[]) {
  let logit: number = reviewWeights[0];
  reviewFeatures.forEach((feature, index) => {
    if (signals.includes(feature)) logit += reviewWeights[index + 1]!;
  });
  return logit >= 0;
}

export function scoreSite(input: Signal[], trusted = false) {
  const signals = [...new Set(input)];
  const points = signals.map((key) => ({
    key,
    points:
      trusted &&
      [
        "brand",
        "typo",
        "homograph",
        "unusual",
        "disguised",
        "credentialPath",
      ].includes(key)
        ? 0
        : weights[key],
  }));
  const score = Math.min(
    100,
    points.reduce((sum, item) => sum + item.points, 0),
  );
  const level =
    score <= 20
      ? "Low"
      : score <= 40
        ? "Moderate"
        : score <= 60
          ? "Suspicious"
          : score <= 80
            ? "High"
            : "Critical";
  const confidence = signals.includes("listed")
    ? "Exact list match"
    : points.filter((item) => item.points).length >= 2
      ? "Multiple indicators"
      : "Limited evidence";
  return { score, level, confidence, points };
}

export function shouldWarnSite(
  risk: ReturnType<typeof scoreSite>,
  threshold = defaultSiteThreshold,
) {
  return (
    risk.confidence === "Exact list match" ||
    (risk.confidence === "Multiple indicators" && risk.score >= threshold)
  );
}
