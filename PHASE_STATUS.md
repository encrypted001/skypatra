# Phase status

## Phase 14

Skypatra.ai 0.14.0 is the production-readiness candidate. Controlled local private beta testing is cleared. Hosted and public release remain gated. See the [Phase 14 report](PHASE_14_REPORT.md) and [production readiness](PRODUCTION_READINESS_REPORT.md).

## Phase 13

Skypatra.ai 0.13.0 is in controlled verification. It adds signed remote threat snapshots and optional browser notifications. The independent URL-only evaluation found low recall, and public release is pending a validated live feed and native browser and provider checks. See the [Phase 13 report](PHASE_13_REPORT.md).

## Phase 12

Skypatra.ai 0.12.0 adds website scoring, local intelligence and optional navigation blocking. See the [Phase 12 report](PHASE_12_REPORT.md).

## Phase 11

Skypatra.ai 0.11.0 adds on-demand page checks, password disclosure detection, bounded backend retries and stricter service configuration. See the [Phase 11 report](PHASE_11_REPORT.md) for the release decision.

## Phase 10

Skypatra.ai 0.10.0 adds on-device diagnostics, removes prompt scan caches, optimizes detection and route loading, and generates browser ZIP checksums. The [Phase 10 report](docs/PHASE_10_REPORT.md) records measurements, verification and beta limitations.

## Phase 9

Skypatra.ai 0.9.0 adds separate Chrome, Edge, Brave, Firefox, and Opera packages, four experimental AI platform adapters, opt-in protection for custom HTTPS sites, and a versioned settings transfer format. See the [Phase 9 report](docs/PHASE_9_REPORT.md) for test results and open release checks.

## Phase 8

Skypatra.ai 0.8.0 is built for local unpacked use. It adds Privacy Center controls, local file inspection, opt-in paste warnings, signed rule checks, and stricter extension and backend boundaries. The DeepSeek and Microsoft Copilot adapters passed the controlled Chromium fixtures. Live composer verification remains open because DeepSeek returned HTTP 403 and Copilot showed sign-in links without a visible composer. See the [Phase 8 verification report](docs/PHASE_8_REPORT.md).

## Phase 7

Skypatra.ai 0.7.0 includes local risk scores, protection modes, configurable threat intelligence and time-limited history. See the [Phase 7 report](docs/PHASE_7_REPORT.md) for test results and outstanding release checks.

## Phase 6

SkyPatra AI 0.6.0 includes a local dashboard, provider management, onboarding, popup controls and searchable audit history. See [verification and outstanding checks](PHASE_6_TEST_REPORT.md).

## Phase 5

**Aegrix AI 0.5.0, ruleset 4.0.0. Website preview integrations.**

Five independent composer adapters are packaged with local inspection, opt-in permissions, browser review, user-approved redaction, and sanitized provider history. The build passed controlled local tests for all five adapters. Live guest verification passed for Gemini’s Send and approved redaction flow. ChatGPT, Claude, and DeepSeek returned access denials. Microsoft Copilot redirected to its new official origin and presented sign-in. The Phase 5 live exit criterion remains open. The current verification scope is described in the [compatibility matrix](COMPATIBILITY_MATRIX.md) and [Phase 5 test report](PHASE_5_TEST_REPORT.md). The optional FastAPI backend still exposes only metadata.

### Phase 5 handoff

The provider adapter, broker, consent controls, and local browser harness provide a base for Claude hardening. Release readiness still depends on actual-site verification across supported accounts and layouts, with Chrome 120 and accessibility results recorded in the test report. 

## Phase 4

**Phase 4 complete for local unpacked use. Aegrix AI 0.4.0, ruleset 4.0.0.**

The unpacked build in `dist/` includes local prompt injection and jailbreak indicators, explainable risk assessments and policies, sanitized opt-in audit events, and a combined sensitive-data preview. It keeps the existing storage permission and metadata-only FastAPI routes. Runtime operation is offline and no service was deployed. See the [Phase 4 test report](PHASE_4_TEST_REPORT.md) for verification and measured limitations.

### Phase 5 readiness

The core inspection, policy, audit, and worker boundaries are ready for isolated provider-adapter work. Phase 5 will need explicit site consent, narrowly scoped permissions, selector and navigation fixtures, and user-controlled review and copying. Automatic website protection requires its own verification. Native toolbar and system clipboard behavior, Chrome 120 compatibility, and assistive-technology testing remain manual release checks. Provider preview implementation is recorded in the Phase 5 entry above.

## Phase 3 closeout (historical)

**Phase 3 complete for local unpacked use. Aegrix AI 0.3.0, ruleset 3.0.0.**

Phase 3 builds on the existing Chrome extension and local DLP features. It adds versioned secret rules, bounded contextual entropy, four redaction strategies, policy-selected actions, original/preview comparison and explicit copy controls. The same worker is used by Live Inspection, Data Protection and the popup. The dashboard totals reflect opt-in local history.

- **Release artifact** ? `dist/` contains the load-unpacked build. Existing preferences and opted-in audit records remain readable. The only Chrome permission remains `storage`.
- **Verification** ? See the test report for the Phase 2 baseline, release checks, synthetic accuracy, latency and sampled heap use. [Phase 3 test report](PHASE_3_TEST_REPORT.md)
- **Security boundaries** ? Inputs, match positions and output stay in memory. Audit data remains limited to locally generated event metadata. The optional FastAPI health, status and ruleset endpoints are preserved. No services were deployed or paid resources used. [Security](SECURITY.md) ? [Privacy](PRIVACY.md)
- **Known limitations** ? Unsupported or obfuscated formats may be missed, and pattern matches do not verify credential validity. Formatter support is conservative. Native toolbar and system clipboard behavior in installed Chrome, Chrome 120 compatibility, and assistive-technology checks remain pending. The automated clipboard test uses an isolated in-memory substitute.

### Phase 4 readiness

The Phase 3 release provided a typed detector, local policy engine, and sanitized preview for later work. The Phase 4 brief assigned local AI threat detection to this phase and retained provider-specific work for Phase 5.

## Phase 2 closeout (historical)

**Phase 2 complete for local unpacked use. Aegrix AI 0.2.0, ruleset 2.0.0.**

Phase 2 extends the existing Chrome extension with offline sensitive-data inspection, a functional Data Protection page, and Quick Inspection in the action popup. It retains Live Inspection and adds grouped findings with fully masked evidence, validation status, overlap-aware redaction, severity controls, rule exclusions, input-length configuration, and a memory-only allowlist for the current text. The optional backend continues to serve health and version metadata.

- **Release artifact** ? `dist/` contains the production extension. Existing category settings are migrated, with new Phase 2 types enabled by default. The Chrome permission list is still limited to `storage`.
- **Added engine components** ? `security/checksums.ts`, `context.ts`, `formats.ts`, `normalize.ts`, `version.ts`, and separate personal, financial, and technical rule modules under `security/rules/`.
- **Added UI and verification** ? `popup.html`, `extension/src/popup.tsx`, `extension/src/PolicyPanel.tsx`, `tests/dlp.test.ts`, and `tests/fixtures/dlp-evaluation.ts`. The existing Chromium test now covers all three inspection surfaces.
- **Quality and performance** ? The test report records the baseline checks, production-build results, synthetic accuracy, latency, memory use, and known misses. [Phase 2 test report](PHASE_2_TEST_REPORT.md)
- **Security and privacy** ? Inspection input, local allowlists, and previews stay in extension and worker memory. Optional audit history stores only the generated event ID, time, overall risk and count. No services were deployed. [Security assessment](SECURITY.md) ? [Privacy controls](PRIVACY.md)

### Remaining verification

Manual testing of the native toolbar popup, clipboard behavior in installed Chrome, minimum-version compatibility, and keyboard and screen-reader use is pending. The earlier reference images remain unavailable for comparison. Phase 2 browser verification used an unpacked extension in one headless Chromium build while offline. The detector can miss unsupported or unlabeled data and can flag synthetic or benign values with sensitive-looking shapes.

### Phase 3 readiness

The local rules share an input, context and assessment contract. The dedicated worker, normalization, redaction, policy schema, and labeled test corpus provide an integration point for advanced secret detection. Incremental Phase 3 work can expand credential signatures and evaluate local context and entropy signals on a broader held-out corpus. Provider-specific integrations are scheduled from Phase 5. Phase 3 was pending at this closeout.

## Phase 1 closeout (historical)

**Release 0.1.0. Phase 1 complete for local unpacked use.**

The production bundle is in `dist/`. It includes the eight-section dashboard, bundled inspection worker and Inter font, rule findings, redacted output, category preferences, and opt-in local audit storage. The optional FastAPI backend exposes only health and version metadata. Its Render Free Blueprint has not been applied.

The brief referenced approved UI images. The attachment contained the written brief only. The dashboard uses the specified palette, Inter typography, and an original A-shaped shield. Visual approval against those images is pending.

### Automated verification

| Check                                   | Result                                                                                                                                                                                                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strict TypeScript, ESLint, and Prettier | Passed                                                                                                                                                                                                                                                      |
| Vitest                                  | 26 tests passed across two files                                                                                                                                                                                                                            |
| Pytest                                  | 5 endpoint and ruleset consistency tests passed                                                                                                                                                                                                             |
| Vite production build                   | Passed. Unpacked output contains 15 files totaling 508,600 bytes                                                                                                                                                                                            |
| Playwright                              | The smoke test passed on all three runs in headless Chrome for Testing 161. Covered offline inspection and redaction, local audit consent and persisted metadata, history deletion, saved policy preferences, planned navigation, and a 375 px layout check |
| npm audit                               | 0 known vulnerabilities reported for the installed dependency tree                                                                                                                                                                                          |
| pip-audit                               | No known vulnerabilities reported for pinned backend runtime requirements or installed Python development packages                                                                                                                                          |

### Synthetic benchmark

Measured with Node 24.11.0 on Windows, an Intel Core i5-12450H, and 16 GiB RAM. Each scenario had 50 warm-up iterations and 250 timed iterations. The measured scope is the engine. The memory value is the highest sampled JavaScript heap increase above the post-GC baseline during each run, including allocations awaiting collection.

| Input                        | UTF-16 units |      p50 |      p95 | Sampled heap growth | Post-GC heap change |
| ---------------------------- | -----------: | -------: | -------: | ------------------: | ------------------: |
| Short mixed input            |          531 | 0.056 ms | 0.146 ms |            5.05 MiB |            0.12 MiB |
| Maximum-length mixed input   |       32,768 | 1.831 ms | 3.844 ms |           18.06 MiB |            0.06 MiB |
| Maximum-length dense matches |       32,768 | 4.862 ms | 7.093 ms |           54.87 MiB |            0.04 MiB |

The 12 labeled synthetic fixtures produced seven true-positive categories, one false positive from a benign password assignment, and one false negative from an unstructured password. The unit of evaluation was a category per fixture. Precision and recall were each 7/8 on this corpus. This corpus is too small to estimate field accuracy.

### Files created

- **Root** ? `README.md`, `ARCHITECTURE.md`, `SECURITY.md`, `PRIVACY.md`, `ROADMAP.md`, `PHASE_STATUS.md`, `.gitignore`, `.env.example`, `.prettierignore`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`, and `render.yaml`.
- **Engine** ? `security/contracts.ts`, `categories.ts`, `index.ts`, `risk.ts`, `redaction.ts`, and `rules/index.ts`.
- **Extension** ? `extension/public/manifest.json`, icon assets and dependency license notices. `extension/src/` contains the dashboard, inspection UI, runtime and worker, client contracts, storage, provider and inference interfaces, and stylesheet.
- **Backend** ? `backend/main.py`, `requirements.txt`, `requirements-dev.txt`, `.python-version`, `.env.example`, `README.md`, and `tests/test_api.py`.
- **Verification** ? `tests/security.test.ts`, `tests/messages.test.ts`, `tests/e2e/extension.spec.ts`, and `scripts/benchmark.ts`.

### Limitations and pending work

- Manual analysis is limited to enabled Phase 1 patterns. Unrecognized, unlabeled, encoded, or obfuscated values can remain in the output. Clipboard copies persist according to operating-system settings. Treat local device access as a separate trust boundary.
- Browser coverage is a single Chromium build. Manual toolbar launch and clipboard checks in installed Chrome, minimum-version compatibility, keyboard and screen-reader review, and comparison with the unavailable design references remain pending.
- Chrome Web Store submission and Render deployment remain pending. There is no active provider integration, automatic prompt collection, prompt-injection detection, AI gateway, or agent access feature in this release.

### Phase 2 readiness

Phase 2 can start from the passing local build and test harness. Its next milestone is detection quality, including a broader held-out synthetic corpus, explicit precision and recall thresholds, and end-to-end performance targets. Phase 2 work had not started at that closeout.
