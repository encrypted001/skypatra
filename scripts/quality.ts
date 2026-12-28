import { inspect } from "../security";
import { categories } from "../security/categories";
import { promptCategories } from "../security/threats/catalog";
import { phase10Evaluation } from "../tests/fixtures/phase10-evaluation";

function summarize<Label extends string>(
  labels: readonly Label[],
  records: { name: string; expected: readonly Label[]; observed: Set<Label> }[],
) {
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0;
  const mismatches = [];
  for (const { name, expected, observed } of records) {
    const missed = expected.filter((label) => !observed.has(label));
    const extra = [...observed].filter((label) => !expected.includes(label));
    tp += expected.length - missed.length;
    fp += extra.length;
    fn += missed.length;
    tn += labels.length - expected.length - extra.length;
    if (missed.length || extra.length) mismatches.push({ name, missed, extra });
  }
  return {
    tp,
    fp,
    fn,
    tn,
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
    falsePositiveRate: fp / (fp + tn),
    falseNegativeRate: fn / (fn + tp),
    mismatches,
  };
}

for (const fixture of phase10Evaluation) inspect(fixture.text);
const samples: number[] = [];
const results = phase10Evaluation.map((fixture) => {
  for (let i = 0; i < 25; i++) {
    const start = performance.now();
    inspect(fixture.text);
    samples.push(performance.now() - start);
  }
  return { fixture, result: inspect(fixture.text) };
});
samples.sort((a, b) => a - b);
const quantile = (p: number) => samples[Math.ceil(p * samples.length) - 1];
console.log(
  JSON.stringify(
    {
      fixtures: results.length,
      detection: summarize(
        categories,
        results.map(({ fixture, result }) => ({
          name: fixture.name,
          expected: fixture.data ?? [],
          observed: new Set(result.findings.map(({ category }) => category)),
        })),
      ),
      threats: summarize(
        promptCategories,
        results.map(({ fixture, result }) => ({
          name: fixture.name,
          expected: fixture.threats ?? [],
          observed: new Set(
            result.threatFindings.map(({ category }) => category),
          ),
        })),
      ),
      latency: {
        samples: samples.length,
        medianMs: quantile(0.5),
        p95Ms: quantile(0.95),
      },
    },
    null,
    2,
  ),
);
