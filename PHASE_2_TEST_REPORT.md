# Phase 2 test report

**Aegrix AI 0.2.0, ruleset 2.0.0**

## Verification

| Check                                | Result                                                                                                                                                                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Phase 1 baseline before edits        | TypeScript, production build, all 26 Vitest tests, all 5 Pytest tests, and the existing offline Chromium smoke test passed.                                                                                                                                                                |
| Phase 2 TypeScript, ESLint, Prettier | Passed.                                                                                                                                                                                                                                                                                    |
| Vitest                               | 81 tests passed across three files. Includes the Phase 1 suite, supported and malformed formats, checksum test vectors, Unicode positions, overlap resolution, size limits, policy migration and overrides, reviewed allowances, and a bounded adversarial input test.                     |
| Playwright                           | The offline integration test passed on both final runs in Chrome for Testing 161. It covered Live Inspection, Data Protection, the packaged popup document, persisted policy, reset, masked evidence, redaction, a reviewed allowance, metadata-only audit history, and responsive layout. |
| Pytest                               | 5 tests passed, including health, status, ruleset agreement and rejection of unsupported metadata requests.                                                                                                                                                                                |
| Production extension                 | Vite build passed. `dist/` contains 18 files totaling 548,349 bytes.                                                                                                                                                                                                                       |
| Dependencies                         | npm audit reported zero vulnerabilities. pip-audit reported no known vulnerabilities for pinned runtime dependencies and for the installed Python environment. No new dependency was added.                                                                                                |

The initial Phase 2 unit run caught an unquoted configuration reference treated as a one-character password. The assignment parser now recognizes the complete reference. The regression case and final suite passed.

The browser test inspected stored IndexedDB records, Chrome local settings, and console output for synthetic markers. It put the browser context offline and intercepted HTTP(S) requests. None were observed in the scenario. The native toolbar popup, installed Chrome clipboard behavior, minimum supported browser version, and assistive technology remain manual checks.

## Synthetic detection quality

The labeled evaluation file is [tests/fixtures/dlp-evaluation.ts](tests/fixtures/dlp-evaluation.ts), separate from the unit test examples. The 32 fixtures use invented values, documentation domains, and reserved network examples. Some labels intentionally represent cases beyond the current rule coverage. Scoring uses one positive per category present in each fixture, rather than per occurrence, character span, subtype, or individual rule.

| Fixtures | True positives | False positives | False negatives | Precision | Recall |     F1 |
| -------: | -------------: | --------------: | --------------: | --------: | -----: | -----: |
|       32 |             23 |               1 |               3 |    95.83% | 88.46% | 92.00% |

The detector flagged one benign dotted rubric as IPv4. It missed an unlabeled passport candidate, an unstructured password, and a lowercase PAN candidate. This small synthetic corpus is a reproducible baseline. It does not estimate field accuracy or measure resistance to all obfuscation.

## Latency and memory

Run with `npm run benchmark`. Measurements used Node.js 24.11.0 on Windows, an Intel Core i5-12450H, and 16 GiB RAM. Each scenario had 50 warm-up scans followed by 250 timed runs. Latency measures the synchronous engine, excluding worker startup, message transfer, and rendering. Heap growth is the largest sampled JavaScript heap increase from the post-setup GC baseline during the whole loop. It includes allocations awaiting collection and does not measure peak browser RSS. Post-GC change is measured after the loop.

| Input                          | UTF-16 units |       p50 |       p95 | Sampled heap growth | Post-GC change |
| ------------------------------ | -----------: | --------: | --------: | ------------------: | -------------: |
| Short mixed input              |        1,425 |  2.128 ms |  3.327 ms |            8.79 MiB |       0.17 MiB |
| Medium mixed input             |        8,192 |  9.672 ms | 11.710 ms |           12.72 MiB |       0.06 MiB |
| Maximum-length mixed input     |       32,768 | 35.266 ms | 43.810 ms |           31.71 MiB |       0.05 MiB |
| Maximum-length dense matches   |       32,768 | 23.481 ms | 28.208 ms |           55.48 MiB |       0.03 MiB |
| Maximum-length malformed input |       32,768 |  4.465 ms |  5.521 ms |           32.58 MiB |       0.04 MiB |

The ReDoS unit regression checks several maximum-size malformed inputs, including an unterminated PEM block, against a broad 2.5-second total budget. The extension watchdog is eight seconds per scan. These checks cover specific stress inputs and do not prove all regex patterns have a fixed runtime on every machine.
