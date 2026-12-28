# Phase 11 validation results

Final Skypatra.ai 0.11.0 builds, Windows, 27 December 2026.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Vitest, nine files | 182 | 0 | 0 |
| Pytest, in-process FastAPI | 9 | 0 | 0 |
| Playwright Chromium | 4 | 0 | 0 |
| Playwright with Chrome | 4 | 0 | 0 |
| Playwright with Edge | 4 | 0 | 0 |
| Playwright with Brave | 4 | 0 | 0 |
| Total | 207 | 0 | 0 |

Firefox 162.0.2 separately passed temporary installation, settings transfer, default permission checks, dashboard and popup loading, and offline worker redaction. Opera passed packaging only.

The four Playwright cases exercised offline inspection, settings and audit controls, worker recovery, synthetic multi-tab composer flows, permission revocation, page checks and cold startup. The page test used a single fixture origin granted in a disposable copy of the manifest. A same-origin HTTPS POST login produced no warnings. A misleading link, external redirect parameter, insecure form override, script source and pressure message produced fixed explanations. Repeated checks preserved the password value, produced no audit entry and made no external request. Navigation cleared the previous result.

The backend tests exercised health and version responses, invalid origins, body and query rejection, header limits, rate limits and signed artifact envelopes. The client tests used mocked responses for malformed data, retries and cold starts. The first retry-count test assumed all three failing routes would finish before cancellation. The corrected test isolates one failing route and verifies three retries at 250, 500 and 1,000 ms.

TypeScript and ESLint passed after correcting a browser type, an unused test argument and a redundant regex escape. The changed TypeScript and manifest files passed targeted Prettier checks. The workspace-wide formatter encountered access-denied errors in existing pytest cache directories. Function coverage reached 93.80% (257 of 274) across the 26 core security files, above the 85% gate. Nested range coverage reached 75.04% (475 of 633). These percentages cover the core engine only.

The 18-case synthetic evaluation retained data precision of 87.50%, recall of 77.78% and F1 of 82.35%. Instruction precision was 100%, recall 75% and F1 85.71%. The data set contains a previously tuned case. The unmatched labels were a Bearer header categorized as an access token, an unlabeled simulated password and an indirect instruction. These results cannot estimate real-world phishing accuracy.

## Reproduction

Run `npm run typecheck`, `npm run lint`, `npm run test:coverage`, `python -m pytest backend/tests -q -p no:cacheprovider`, `npm run build`, `npm run build:all` and `npm run package:browsers`. Use `npm run test:e2e` with Playwright Chromium. For branded runs set `AEGRIX_TEST_CHROMIUM` to the browser executable, `SKYPATRA_TEST_BUILD` to its matching unpacked directory and `SKYPATRA_TEST_CDP_INSTALL=1` for Chrome. For Firefox set `SKYPATRA_TEST_FIREFOX` and run `node tests/firefox-smoke.mjs`.

Run `npm audit`, `python -m pip_audit -r backend/requirements.txt --no-deps --disable-pip` and the Gitleaks and Semgrep jobs in [the security workflow](.github/workflows/security.yml). See the [security audit](SECURITY_AUDIT.md) and [performance report](PERFORMANCE_REPORT.md) for scope and measurements.
