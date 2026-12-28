# Phase 12 benchmark results

Windows, 27 December 2026. All samples used local synthetic fixtures. The page and URL tests measure different operations.

## URL classification

Run `node --import tsx scripts/site-benchmark.ts`. The Phase 11 comparator uses the prior HTTP, user-information, encoded hostname and deep-subdomain checks. The Phase 12 comparator uses the moderate score boundary of 21. This measures URL triage, with no DOM, list, trust exception or two-signal warning gate. The test set has 12 suspicious and 12 benign cases.

| Classifier | Accuracy | Precision | Recall | F1 | False positives | False negatives |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Phase 11 URL indicators | 54.17% | 57.14% | 33.33% | 42.11% | 25.00% | 66.67% |
| Phase 12 rules | 83.33% | 90.00% | 75.00% | 81.82% | 8.33% | 25.00% |
| Logistic regression | 83.33% | 90.00% | 75.00% | 81.82% | 8.33% | 25.00% |

Across 1,000 timed batches of 24 pre-parsed URLs following 100 warmup batches, median and p95 per URL were 0.00016 and 0.00024 ms for Phase 11, 0.00296 and 0.00428 ms for Phase 12, and 0.00310 and 0.00351 ms for the model. These timings exclude browser and storage costs. See the [error analysis](FALSE_POSITIVE_REPORT.md) and [model evaluation](ML_EVALUATION_REPORT.md).

## Browser cost

The direct page benchmark used 3,100 same-origin links, ten warmups and 100 Playwright evaluations of the page scanner. The 3,000-node bound returned partial coverage. With concurrent browser activity, Phase 12 measured 50.52 ms median and 101.20 ms p95. Repeating without the other suites measured 4.86 ms median and 5.76 ms p95. The equivalent Phase 11 sample measured 2.44 and 3.58 ms. The additional link checks increased scan cost. The browser interaction test also measured 295–2,285 ms from click to result in a background popup tab, including automation polling.

The ungranted fixture renderer accumulated 8.88 ms of main-thread task time over 15 idle seconds, compared with 6 ms in Phase 11. This represents one renderer's task time, excluding other processes. The popup and dashboard heap samples below can share a renderer. They cannot establish total extension RAM or CPU.

| Browser | Popup ready ms | Dashboard ready ms | Popup heap bytes | Median Send to review ms |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 175 | 1,468 | 9,283,280 | 183 |
| Chrome | 264 | 1,660 | 8,988,696 | 184 on retest |
| Edge | 323 | 761 | 8,875,404 | 255 |
| Brave | 165 | 1,259 | 8,759,772 | 190 |

These are single cold-profile samples from `npm run test:e2e -- performance.spec.ts` and nine synthetic Send interactions per browser. The four popup readiness samples met 500 ms. The Phase 11 range was 168–292 ms. The compressed Chrome archive grew from 317,074 to 324,393 bytes. Extended sessions, native toolbar latency and system-wide resource costs remain unmeasured.
