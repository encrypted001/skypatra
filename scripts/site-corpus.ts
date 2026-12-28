import { createInterface } from "node:readline";
import {
  defaultSiteThreshold,
  scoreSite,
  shouldWarnSite,
  suggestUrlReview,
  urlSignals,
} from "../security/siteRisk";

const counts = () => ({ tp: 0, fn: 0, fp: 0, tn: 0 });
const newGroup = () => ({
  warning: counts(),
  model: counts(),
  combined: counts(),
});
const groups = { all: newGroup(), httpsOnly: newGroup(), httpOnly: newGroup() };
const httpsPhishingDiagnostics = {
  noSignals: 0,
  singleSignal: 0,
  multipleBelowThreshold: 0,
  warning: 0,
};
const positive = process.argv.includes("--phishing-label-one") ? "1" : "0";
let skipped = 0;

function metrics({ tp, fn, fp, tn }: ReturnType<typeof counts>) {
  return {
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
    f1: 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : null,
    falsePositiveRate: fp + tn ? fp / (fp + tn) : null,
    falseNegativeRate: tp + fn ? fn / (tp + fn) : null,
  };
}

for await (const line of createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
})) {
  const row: { url?: unknown; label?: unknown } = JSON.parse(line);
  const url = typeof row.url === "string" ? URL.parse(row.url) : null;
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    (row.label !== "0" && row.label !== "1")
  ) {
    skipped++;
    continue;
  }
  const signals = urlSignals(url);
  const risk = scoreSite(signals);
  const warning = shouldWarnSite(risk);
  if (url.protocol === "https:" && row.label === positive) {
    if (warning) httpsPhishingDiagnostics.warning++;
    else if (!signals.length) httpsPhishingDiagnostics.noSignals++;
    else if (signals.length === 1) httpsPhishingDiagnostics.singleSignal++;
    else httpsPhishingDiagnostics.multipleBelowThreshold++;
  }
  const model = suggestUrlReview(signals);
  const decisions = { warning, model, combined: warning || model };
  for (const group of [
    groups.all,
    url.protocol === "https:" ? groups.httpsOnly : groups.httpOnly,
  ]) {
    for (const key of ["warning", "model", "combined"] as const) {
      const outcome =
        row.label === positive
          ? decisions[key]
            ? "tp"
            : "fn"
          : decisions[key]
            ? "fp"
            : "tn";
      group[key][outcome]++;
    }
  }
}

const all = groups.all.warning;
const httpsOnly = groups.httpsOnly.warning;
if (Object.values(all).every((count) => count === 0))
  throw Error("No labeled HTTP or HTTPS URLs were evaluated.");
console.log(
  JSON.stringify(
    {
      threshold: defaultSiteThreshold,
      all,
      httpsOnly,
      skipped,
      httpsPhishingDiagnostics,
      metrics: { all: metrics(all), httpsOnly: metrics(httpsOnly) },
      comparisons: Object.fromEntries(
        Object.entries(groups).map(([group, values]) => [
          group,
          Object.fromEntries(
            Object.entries(values).map(([key, value]) => [
              key,
              { ...value, ...metrics(value) },
            ]),
          ),
        ]),
      ),
    },
    null,
    2,
  ),
);
