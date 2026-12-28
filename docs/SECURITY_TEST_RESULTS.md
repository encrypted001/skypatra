# Phase 7 verification

The local Windows build used Node 24.11.0, an Intel i5-12450H and 16 GiB RAM. The unpacked MV3 extension contains 20 files totaling 808,576 bytes. Production builds for the extension and content script passed. TypeScript and ESLint passed.

| Check | Result | Scope |
| --- | --- | --- |
| Vitest with threads | 165 passed in seven files | Detection, false positives, checksums, duplicate handling, redaction, Unicode, encoding, bounded input, policies, score bands, rule verification, rollback, history statistics and backend failure |
| Pytest | 6 passed | In-process FastAPI requests, route contracts, body and query rejection, origin restrictions and rate limiting |
| Playwright | 2 passed in 41.1 seconds | Real local Chromium, offline extension UI and synthetic provider pages |

The initial dense Unicode test exceeded five seconds. The optimized normalization path passed with the original timeout. The sandbox blocked subprocess creation for Playwright and the benchmark transformer. Both completed with local process permission. An intermediate Strict-mode test exposed a high-severity score below the review threshold. The corrected build passed the policy tests and Chromium review flow.

The browser fixture supplies five temporary grants and routes navigation to local HTML. The production manifest has optional origins. The suite checks approved redaction, separate manual sending, cancellation, duplicate suppression, Monitor and Strict behavior, permission revocation, unsupported layouts and masked evidence. The offline UI suite checks popup and dashboard inspection, preferences, history, deletion and clipboard handling. These are controlled browser tests. Live sites and Render were outside the run.

## Engine measurements

The benchmark ran 50 warmups and 250 timed scans per scenario. Units are UTF-16 code units. Times are milliseconds. Peak RSS measures the entire Node process. The timings exclude worker startup, browser messaging and rendering.

| Scenario | Units | Median ms | p95 ms | Peak RSS MiB |
| --- | ---: | ---: | ---: | ---: |
| everyday | 75 | 1.104 | 2.289 | 108.48 |
| mixed fixtures | 4552 | 11.648 | 17.817 | 108.79 |
| medium | 8192 | 20.879 | 82.151 | 122.27 |
| maximum length | 32768 | 64.958 | 125.207 | 289.52 |
| dense matches | 32768 | 39.687 | 55.434 | 259.72 |
| malformed stress | 32768 | 10.399 | 13.474 | 261.85 |

The five fixture sends reached their review dialogs in 515.8, 228.4, 217, 220.1 and 238.6 ms. The median was 228.4 ms. This includes browser automation, the 100 ms debounce and UI work. The 11 saved engine durations ranged from 0 to 85 ms after rounding. Dashboard and popup navigation took 89.2 and 175.2 ms. The chat renderer heap increased from 5,267,352 to 7,868,492 bytes during the test. These are single-run measurements. Typing latency was not measured.

## Detection quality

The evaluation counts category matches per fixture. It measures a small synthetic corpus and cannot establish production accuracy.

| Corpus | Fixtures | True positives | False positives | Misses | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Sensitive data | 59 | 43 | 1 | 5 | 97.7% | 89.6% |
| Instruction | 27 | 14 | 1 | 2 | 93.3% | 87.5% |

The data rules flagged IPv4-looking notation and missed an unlabeled passport, an unstructured password, lowercase PAN, an unsupported vendor token and an obscured credential reference. The instruction rules missed an indirect paraphrase and an unsupported language. They flagged a disclosure request with insufficient authorization context. The unit suite separately exercises new business labels, domains and imported signatures.

[Phase 7 execution report](PHASE_7_REPORT.md)
