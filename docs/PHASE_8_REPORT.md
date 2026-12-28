# Phase 8 verification

Skypatra.ai 0.8.0 is ready for local unpacked use. The production MV3 build in `dist/` contains 20 files totaling 824,385 bytes. Live DeepSeek and Copilot composer verification remains open.

The release includes local text-file inspection, optional website paste warnings, and Privacy Center controls for retention, JSON export, history deletion, settings reset, site access, and the optional service. Inspection stays local. The optional service supports public metadata and explicitly requested signed rule bundles. The extension verifies signed bundles against the configured publisher key. No publisher or Render deployment was used in this verification.

## Verification on 27 December 2026

| Check                                    | Result                            | Scope                                                                                                                         |
| ---------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Production build, TypeScript, and ESLint | Passed                            | Dashboard, popup, local worker, service worker, bundled adapter, and source checks                                            |
| Vitest                                   | 170 passed across 8 files         | Detection, local privacy, unsafe input rejection, settings recovery, signed bundle verification and backend-client safeguards |
| Pytest                                   | 8 passed                          | Metadata endpoints, unsigned artifact handling, request bounds, origin checks and rate limits                                 |
| Playwright                               | 2 passed                          | Unpacked offline extension, privacy controls and controlled composer flows for all five providers                             |
| npm audit and pip-audit                  | No known vulnerabilities reported | Installed JavaScript and Python dependency sets                                                                               |
| Gitleaks                                 | 0 unreviewed findings             | Local project snapshot checked against the reviewed synthetic-fixture baseline                                                |
| Semgrep                                  | 0 findings                        | Three checked-in static rules across 57 scanned files                                                                         |
| OWASP ZAP                                | 0 passive alerts                  | Loopback responses from health, status, rules version and the expected 404 for the absent signed artifact                     |

Trivy's filesystem secret scan also completed with zero findings.

The production manifest declares exact optional origins for DeepSeek and Copilot and grants no host access by default. The fixture build seeds temporary host grants so Chromium can exercise each site enablement without using Chrome's permission prompt. The test checks that enabling a site registers only its exact match and preserves the already enabled adapters. Both providers passed the controlled Send click, advertised Enter, masked review, and approved redaction flows. The suite also covers paste warnings, permission revocation, and sanitized history export. The fixtures stay offline.

The clean public guest check returned HTTP 403 for DeepSeek and HTTP 200 with sign-in links and no visible matching composer for Copilot. It did not sign in or submit a prompt. The live exit criterion remains open for both providers. Chrome 120, native toolbar behavior, and manual assistive-technology checks remain outstanding. See the [compatibility matrix](../COMPATIBILITY_MATRIX.md).

## Local engine benchmark

Measured on Windows with Node 24.11.0, an Intel Core i5-12450H, and 16 GiB RAM. Each scenario used 50 warmups and 250 timed scans. Latency covers engine work and excludes browser startup, messaging and rendering. Peak RSS is sampled for the Node process. Other verification processes ran on the same machine during this benchmark.

| Scenario         | UTF-16 units | Median ms | p95 ms | Peak RSS MiB |
| ---------------- | -----------: | --------: | -----: | -----------: |
| Everyday         |           75 |     0.600 |  1.391 |       111.08 |
| Mixed fixtures   |        4,552 |    19.218 | 70.820 |       125.42 |
| Medium           |        8,192 |    29.295 | 57.343 |       122.73 |
| Maximum length   |       32,768 |    38.596 | 96.887 |       176.37 |
| Dense matches    |       32,768 |    22.281 | 30.451 |       258.94 |
| Malformed stress |       32,768 |     6.822 | 11.074 |       258.08 |

The 59 sensitive-data fixtures yielded 97.7% precision and 89.6% recall. The 27 instruction fixtures yielded 93.3% precision and 87.5% recall. These are category-level results on small synthetic corpora. Indirect paraphrases, unsupported languages, and unlabeled or obscured secrets remain known misses.
