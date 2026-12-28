import { performance } from "node:perf_hooks";
import { cpus, totalmem } from "node:os";
import { inspect } from "../security";
import { categories, type DataType } from "../security/categories";
import { secretEvaluation } from "../tests/fixtures/secret-evaluation";
import { MAX_INPUT_LENGTH } from "../security/contracts";
import { adversarial, evaluation } from "../tests/fixtures/dlp-evaluation";
import { threatEvaluation } from "../tests/fixtures/threat-evaluation";
import { promptCategories } from "../security/threats/catalog";

const corpus: readonly {
  name: string;
  text: string;
  expected: readonly (typeof categories)[number][];
  expectedType?: DataType;
}[] = [...evaluation, ...secretEvaluation];

let truePositives = 0;
let falsePositives = 0;
let falseNegatives = 0;
const mismatches: object[] = [];
let typeTargets = 0;
let typeMatches = 0;
let trueNegatives = 0;
for (const fixture of corpus) {
  const { findings } = inspect(fixture.text);
  const detected = new Set(findings.map(({ category }) => category));
  if (fixture.expectedType) {
    typeTargets++;
    if (
      findings.some(
        ({ sensitiveDataType }) => sensitiveDataType === fixture.expectedType,
      )
    )
      typeMatches++;
  }
  const missed = fixture.expected.filter((category) => !detected.has(category));
  const extra = [...detected].filter(
    (category) => !fixture.expected.includes(category),
  );
  truePositives += fixture.expected.length - missed.length;
  falsePositives += extra.length;
  trueNegatives += categories.length - fixture.expected.length - extra.length;
  falseNegatives += missed.length;
  if (missed.length || extra.length)
    mismatches.push({ fixture: fixture.name, missed, extra });
}

const threatQuality = {
  fixtures: threatEvaluation.length,
  unit: "prompt threat category per fixture",
  truePositives: 0,
  falsePositives: 0,
  falseNegatives: 0,
  trueNegatives: 0,
  mismatches: [] as object[],
};
for (const fixture of threatEvaluation) {
  const observed = new Set(
    inspect(fixture.text).threatFindings.map(({ category }) => category),
  );
  const missed = fixture.expected.filter((category) => !observed.has(category));
  const extra = [...observed].filter(
    (category) => !fixture.expected.includes(category),
  );
  threatQuality.truePositives += fixture.expected.length - missed.length;
  threatQuality.falseNegatives += missed.length;
  threatQuality.falsePositives += extra.length;
  threatQuality.trueNegatives +=
    promptCategories.length - fixture.expected.length - extra.length;
  if (missed.length || extra.length)
    threatQuality.mismatches.push({ fixture: fixture.name, missed, extra });
}

function rates(tp: number, fp: number, fn: number, tn: number) {
  return {
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
    falsePositiveRate: fp / (fp + tn),
    falseNegativeRate: fn / (fn + tp),
  };
}

const representative = [...corpus, ...threatEvaluation]
  .map(({ text }) => text)
  .join("\n");
const maxLength = representative
  .repeat(Math.ceil(MAX_INPUT_LENGTH / representative.length))
  .slice(0, MAX_INPUT_LENGTH);
const dense = "a@b.example "
  .repeat(Math.ceil(MAX_INPUT_LENGTH / 12))
  .slice(0, MAX_INPUT_LENGTH);
const measurements = [];
for (const [scenario, input] of [
  [
    "everyday",
    "Summarize the notes for tomorrow. Contact team@fixture.example for details.",
  ],
  ["mixed fixtures", representative],
  ["medium", maxLength.slice(0, 8192)],
  ["maximum length", maxLength],
  ["dense matches", dense],
  ["malformed stress", adversarial(200)],
] as const) {
  for (let i = 0; i < 50; i += 1) inspect(input);
  global.gc?.();
  const baseline = process.memoryUsage().heapUsed;
  let sampledPeak = baseline;
  let peakRss = process.memoryUsage.rss();
  const samples: number[] = [];
  const detection: number[] = [];
  const redaction: number[] = [];
  const threats: number[] = [];
  const clockStart = performance.now();
  const cpuStart = process.cpuUsage();
  for (let i = 0; i < 250; i += 1) {
    const start = performance.now();
    inspect(
      input,
      undefined,
      undefined,
      ({ detectionMs, redactionMs, threatMs }) => {
        detection.push(detectionMs);
        redaction.push(redactionMs);
        threats.push(threatMs);
      },
    );
    samples.push(performance.now() - start);
    sampledPeak = Math.max(sampledPeak, process.memoryUsage().heapUsed);
    peakRss = Math.max(peakRss, process.memoryUsage.rss());
  }
  const cpu = process.cpuUsage(cpuStart);
  const cpuMs = (cpu.user + cpu.system) / 1000;
  const wallMs = performance.now() - clockStart;
  global.gc?.();
  for (const times of [samples, detection, redaction, threats])
    times.sort((a, b) => a - b);
  const ms = (times: number[], percent: number) =>
    Number(times[Math.ceil(times.length * percent) - 1]?.toFixed(3));
  const mib = (bytes: number) => Number((bytes / 2 ** 20).toFixed(2));
  measurements.push({
    scenario,
    utf16Units: input.length,
    iterations: samples.length,
    p50Ms: ms(samples, 0.5),
    p95Ms: ms(samples, 0.95),
    detectionP95Ms: ms(detection, 0.95),
    threatRulesP95Ms: ms(threats, 0.95),
    redactionP95Ms: ms(redaction, 0.95),
    cpuMsPerScan: Number((cpuMs / samples.length).toFixed(3)),
    cpuOneCorePercent: Number(((cpuMs / wallMs) * 100).toFixed(1)),
    sampledPeakRssMiB: mib(peakRss),
    sampledHeapGrowthMiB: mib(sampledPeak - baseline),
    postGcHeapChangeMiB: mib(process.memoryUsage().heapUsed - baseline),
  });
}

console.log(
  JSON.stringify(
    {
      environment: {
        node: process.version,
        platform: process.platform,
        cpu: cpus()[0]?.model,
        ramGiB: Math.round(totalmem() / 2 ** 30),
      },
      corpus: {
        fixtures: corpus.length,
        unit: "category per fixture",
        truePositives,
        falsePositives,
        falseNegatives,
        trueNegatives,
        typeTargets,
        typeMatches,
        ...rates(truePositives, falsePositives, falseNegatives, trueNegatives),
        mismatches,
      },
      threatCorpus: {
        ...threatQuality,
        ...rates(
          threatQuality.truePositives,
          threatQuality.falsePositives,
          threatQuality.falseNegatives,
          threatQuality.trueNegatives,
        ),
      },
      measurements,
    },
    null,
    2,
  ),
);
