# Phase 3 test report

**Aegrix AI 0.3.0, ruleset 3.0.0**

## Verification

| Check                        | Result                                                                                                                                                                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 2 baseline             | Existing 81 Vitest tests, 5 Pytest tests, offline Chromium smoke, type checking and production build passed before Phase 3 changes.                                                                                                                                 |
| Phase 3 unit tests           | 120 passed in four files. Covers all 22 versioned provider rules, invalid and contextual candidates, bounded entropy, prototype-pollution input, overlapping ranges, review policies, JSON/YAML and source inputs, size rejection and malformed-input stress.       |
| TypeScript, ESLint, Prettier | Passed.                                                                                                                                                                                                                                                             |
| Offline Chromium             | Both runs passed. Verified Live Inspection, Data Protection, popup, provider type labels, consistent redaction, saved policies, opt-in audit, clear and removal actions, no observed HTTP(S) requests, and an isolated clipboard write of the exact sanitized text. |
| Backend regression           | 5 passed, including health, status, ruleset agreement and metadata-only requests.                                                                                                                                                                                   |
| Release bundle               | Vite built 18 unpacked files totaling 569,288 bytes. The extension requests only the existing storage permission.                                                                                                                                                   |
| Dependency audits            | npm reported zero known vulnerabilities. Both pinned runtime and installed Python environment audits reported no known vulnerabilities. No dependencies were added.                                                                                                 |

An initial unit run flagged a public token label through the legacy environment detector. The same context exclusion now applies to that detector and the entropy fallback. An initial Chromium attempt timed out at the new policy selector. The test now addresses the combobox by its accessible role and name.

The smoke test ran the packaged extension in Chrome for Testing 161 with the browser context offline. It inspected stored preference and audit records and checked logs for synthetic input markers. Clipboard calls were isolated using an in-memory substitute, and did not change the system clipboard. Native toolbar and clipboard behavior, the minimum supported Chrome version, and assistive technology remain manual checks.

## Synthetic detection quality

The evaluator combines the 32 Phase 2 DLP fixtures and 27 separately written Phase 3 secret fixtures. They contain invented values or reserved examples and are separate from unit-test data. Phase 3 checks additional categories and contexts in the same fixed set of category labels. A positive is a distinct category in one fixture. Scoring is not per token span or per repeated occurrence.

| Fixtures | True positives | False positives | False negatives | True negatives | Precision | Recall |     F1 | False-positive rate |
| -------: | -------------: | --------------: | --------------: | -------------: | --------: | -----: | -----: | ------------------: |
|       59 |             43 |               1 |               5 |          1,308 |    97.73% | 89.58% | 93.48% |             0.0764% |

All 20 explicitly labeled secret-type targets matched their expected type. The false positive was benign dotted notation that fit IPv4 syntax. The misses were an unlabeled passport, an unstructured password, a lowercase PAN, an unlabeled unsupported vendor secret, and an obscured credential. The false-positive rate is computed over all negative fixture/category pairs and should not be interpreted as the percentage of real prompts that might be flagged. This small synthetic evaluation establishes a repeatable benchmark and does not establish production accuracy.

## Measured latency and memory

Run `npm run benchmark`. Measurements used Windows, Node.js 24.11.0, a 12th Gen Intel Core i5-12450H, and 16 GiB RAM. Each row represents 250 measured runs after 50 warm-up runs. The timing covers the engine on the Node process, without browser worker startup, message transfer or rendering. Detection includes validation, matching, normalization and risk. Independent p95 columns are percentiles of separate samples and are not expected to add up exactly.

| Scenario                       | UTF-16 units | Total p50 | Total p95 | Detection p95 | Redaction p95 | Sampled heap growth | Post-GC change |
| ------------------------------ | -----------: | --------: | --------: | ------------: | ------------: | ------------------: | -------------: |
| Short mixed input              |        2,917 |  4.909 ms |  6.319 ms |      6.232 ms |      0.068 ms |            9.79 MiB |       0.23 MiB |
| Medium mixed input             |        8,192 | 12.287 ms | 15.444 ms |     14.961 ms |      0.139 ms |           13.02 MiB |       0.20 MiB |
| Maximum-length mixed input     |       32,768 | 49.123 ms | 62.148 ms |     61.651 ms |      0.471 ms |           33.39 MiB |       0.14 MiB |
| Maximum-length dense matches   |       32,768 | 34.915 ms | 41.171 ms |     40.182 ms |      1.741 ms |          103.00 MiB |       0.11 MiB |
| Maximum-length malformed input |       32,768 |  6.251 ms |  7.660 ms |      7.562 ms |      0.049 ms |           63.69 MiB |       0.11 MiB |

Sampled heap growth is the maximum JavaScript heap increase measured across the entire loop, including objects awaiting collection. It does not represent per-scan memory or peak browser RSS. A broad 2.5-second regression limit covers selected malformed near-matches and the browser watchdog remains eight seconds per scan. These are measured safeguards for the exercised inputs. They are not a general proof of fixed runtime.
