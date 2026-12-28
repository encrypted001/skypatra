# Phase 12 · Advanced threat intelligence and detection

**Skypatra.ai 0.12.0 is a GO for controlled unpacked beta testing and a NO-GO for public production release.** The configured security checks found no critical or high-severity issues. The remaining release blockers include an independently verified threat source, native permission checks, public privacy disclosures and store review. Additional cost was ₹0. No deployment or publication occurred.

## Delivered

The popup now reports a 0–100 website score, contributing evidence, confidence and recommended actions. The new Website intelligence dashboard manages the list, warning threshold, host exceptions, temporary pauses and local feedback. Browser navigation checks use existing URL visibility. Optional main-frame blocking applies to exact, active list entries. The browser can show per-tab block counts. The popup gives a warning for uncertain findings.

The local database starts with **zero entries**. One fixture entry was imported and cleared during browser testing. The limit is 500 entries and 64 KiB per snapshot. The two supported sources are local JSON and an optional operator-managed Render file. Daily updates require explicit opt-in. No public feed was enabled. [Feed decisions](THREAT_FEED_SOURCES.md) · [Architecture and format](THREAT_INTELLIGENCE_ARCHITECTURE.md)

## Results

| Check | Outcome |
| --- | --- |
| URL triage | 83.33% accuracy, 90% precision, 75% recall, 81.82% F1, 8.33% false-positive rate and 25% false-negative rate on 24 synthetic URLs. Phase 11 accuracy was 54.17%. |
| Classifier | Logistic regression tied the rules. The extension ships the rules only. |
| Performance | Direct page scan median 4.86 ms and p95 5.76 ms, up from 2.44 and 3.58 ms in Phase 11. Popup readiness 165–323 ms. The idle renderer accumulated 8.88 ms of task time in 15 seconds. Popup heap samples ranged from 8.76 to 9.28 MB. |
| Tests | 186 Vitest, 10 Pytest and 16 Playwright cases passed after retesting. Zero unresolved failures or skips in these suites. Firefox passed a separate offline smoke test. |
| Coverage | 94.18% of functions and 75.37% of nested ranges in 27 core security files. |
| Security | Zero known vulnerabilities in the audited dependency sets, zero unreviewed Gitleaks findings and zero matches across three Semgrep rules. |
| Builds | Five unsigned ZIPs passed manifest, integrity and SHA-256 verification. [Checksums](releases/SHA256SUMS-0.12.0.txt) · [Installation](docs/BUILD_GUIDE.md) |

The URL experiment measures selected synthetic cases, with no live phishing accuracy estimate. See the [detection report](DETECTION_ENGINE_REPORT.md), [false positives](FALSE_POSITIVE_REPORT.md), [model evaluation](ML_EVALUATION_REPORT.md), [benchmarks](BENCHMARK_RESULTS.md) and [security audit](SECURITY_AUDIT.md).

## Verification and limitations

Chromium, Chrome, Edge and Brave ran the four browser cases for composer protection, offline UI, website analysis and startup. Tests verified a blocked fixture navigation, pause and resume, a host exception, local feedback and database deletion. Chrome initially missed the Monitor warning after reload. The test now waits for the adapter's active status before sending. Chrome passed the retest. The first checkbox test also needed to wait for the asynchronous setting change. The invalid endpoint test now checks asynchronous rejection. TypeScript, ESLint and targeted Prettier checks passed. Existing inaccessible pytest caches blocked workspace-wide formatting.

The browser test pre-granted blocking permission in a disposable manifest. Native consent, permission revocation, live provider layouts, actual Render synchronization, long sessions, Firefox blocking and Opera runtime remain open. The extension provides a popup warning and browser-level blocks. It does not provide a custom navigation interstitial, a global blocked count, QR decoding, download-file inspection or complete JavaScript redirect tracing. Browser suspension can delay rule expiry. An exact match verifies list membership only.

For manual review, use a reserved fixture and inspect it with the toolbar. Import a reviewed list, grant blocking, check the badge, pause, resume and add an exception. Revoke permission and verify the resulting state. Test expiry and failed refresh on an authorized service. Confirm that privacy deletion removes the website findings. Use the [security workflow](.github/workflows/security.yml) for validation commands.

## Modified files

- Core and browser logic in `security/siteRisk.ts`, `extension/src/{siteDatabase,siteService,pageSignals,background,client,backend/status}.ts` and `extension/src/{PageCheck,SiteDashboard,App}.tsx`.
- Backend and packaging in `backend/main.py`, `extension/public/manifest.json`, `scripts/package-browsers.py`, `package.json` and `package-lock.json`.
- Tests and evaluation in `tests/siteRisk.test.ts`, `tests/e2e/{browser,page-check}.spec.ts`, `backend/tests/test_api.py` and `scripts/site-benchmark.ts`.
- Reports, README, roadmap, phase status, permission and privacy guidance, browser installation and compatibility notes, release readiness and backend documentation.

## Phase 13 priorities

Secure a licensed and independently validated source, authenticate signed snapshots, evaluate multilingual pages on a larger independent corpus, test alarm recovery and native browser permissions, and profile extended sessions. Complete the store and privacy requirements before public release. Progress is tracked in the [Phase 13 report](PHASE_13_REPORT.md).
