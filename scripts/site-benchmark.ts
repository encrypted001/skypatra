import {
  scoreSite,
  shouldWarnSite,
  urlSignals,
  reviewFeatures,
  reviewWeights,
  suggestUrlReview,
} from "../security/siteRisk";

// Synthetic URL-only experiment. Each reserved hostname belongs to exactly one split.
const training = {
  positive: [
    "gogle.test",
    "paypa1.test",
    "microsoft.verify.test",
    "gitub.test",
    "openai-support.test",
    "pаypal.test",
    "apple.billing.test",
    "coinbase-wallet.test",
    "http://paypai.test",
    "http://google.account.test",
  ],
  negative: [
    "books.test",
    "photos.test",
    "intranet.test",
    "http://plain.test",
    "a.b.c.d.e.f.test",
    "münchen.test",
    "http://catalog.test",
    "lakes.test",
    "blog.test",
    "café.test",
  ],
};
const validation = {
  positive: [
    "applle.test",
    "googIe.test",
    "microsoft-auth.test",
    "http://github.account.test",
    "gооgle.test",
  ],
  negative: [
    "orchard.test",
    "http://shop.test",
    "résumé.test",
    "archive.test",
    "google.com",
  ],
};
const testing = {
  positive: [
    "paypol.example",
    "pаypal.example",
    "google-login.example",
    "microsoft.verify.example",
    "http://openai.help.example",
    "githb.example",
    "apple.com.access.example",
    "coinbase-auth.example",
    "https://portal.example/a%2Flogin",
    "http://goggle.example",
    "http://accounts.example",
    "billing.example",
  ],
  negative: [
    "support.google.com",
    "login.microsoftonline.com",
    "github.com",
    "chatgpt.com",
    "paypal.com",
    "http://library.example",
    "www.books.example",
    "münchen.example",
    "apple-pie.example",
    "photos.example",
    "http://news.example",
    "blog.example",
  ],
};
const used = new Set<string>();
function split(data: typeof training) {
  return [true, false].flatMap((positive) =>
    (positive ? data.positive : data.negative).map((raw) => {
      const url = new URL(raw.includes("://") ? raw : "https://" + raw);
      if (used.has(url.hostname)) throw Error("Split overlap");
      used.add(url.hostname);
      return { url, positive };
    }),
  );
}
const train = split(training),
  valid = split(validation),
  test = split(testing);
const features = reviewFeatures;
const model = new Float64Array(features.length + 1);
const vector = (url: URL) => {
  const signals = urlSignals(url);
  return [1, ...features.map((key) => Number(signals.includes(key)))];
};
function probability(x: number[]) {
  const sum = x.reduce((total, v, i) => total + v * model[i]!, 0);
  return 1 / (1 + Math.exp(-sum));
}
for (let epoch = 0; epoch < 150; epoch++) {
  for (const row of train) {
    const x = vector(row.url);
    const error = Number(row.positive) - probability(x);
    x.forEach((value, i) => {
      model[i]! += 0.08 * (error * value - 0.01 * model[i]!);
    });
  }
}
function evaluate(rows: typeof test, predict: (url: URL) => boolean) {
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  const errors: string[] = [];
  for (const { url, positive } of rows) {
    const result = predict(url);
    if (result !== positive) errors.push(url.hostname);
    if (result && positive) tp++;
    else if (result) fp++;
    else if (positive) fn++;
    else tn++;
  }
  return {
    tp,
    tn,
    fp,
    fn,
    accuracy: (tp + tn) / rows.length,
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
    fpr: fp / (fp + tn),
    fnr: fn / (fn + tp),
    errors,
  };
}
const threshold = [0.5, 0.4, 0.6].sort(
  (a, b) =>
    evaluate(valid, (u) => probability(vector(u)) >= b).f1 -
    evaluate(valid, (u) => probability(vector(u)) >= a).f1,
)[0]!;
const baseline = (url: URL) =>
  url.protocol === "http:" ||
  !!url.username ||
  !!url.password ||
  url.hostname.includes("xn--") ||
  url.hostname.split(".").length > 5;
const rules = (url: URL) => shouldWarnSite(scoreSite(urlSignals(url)));
if (
  threshold !== 0.5 ||
  model.some((weight, index) => weight !== reviewWeights[index])
)
  throw Error("The shipped review model differs from the training run.");
const logistic = (url: URL) => suggestUrlReview(urlSignals(url));
function time(predict: (url: URL) => boolean) {
  const samples: number[] = [];
  let hits = 0;
  for (let i = 0; i < 1100; i++) {
    const start = performance.now();
    for (const { url } of test) hits += Number(predict(url));
    if (i >= 100) samples.push((performance.now() - start) / test.length);
  }
  samples.sort((a, b) => a - b);
  return { medianMs: samples[499], p95Ms: samples[949], hits };
}
console.log(
  JSON.stringify(
    {
      split: [train.length, valid.length, test.length],
      threshold,
      modelBytes: model.byteLength,
      results: [
        baseline,
        rules,
        logistic,
        (url: URL) => rules(url) || logistic(url),
      ].map((predict) => ({
        ...evaluate(test, predict),
        ...time(predict),
      })),
    },
    null,
    2,
  ),
);
