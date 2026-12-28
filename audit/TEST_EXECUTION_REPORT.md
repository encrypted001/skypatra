# Test execution report

Fresh tests ran against a copied 0.14.0 source tree in `test-results/implementation-audit-worktree`. Node 24.11.0, the installed project dependencies, Python 3.14.11, local Playwright Chromium and installed Firefox were used. Browser tests used disposable offline profiles and synthetic data. The package audit tested the retained release separately from the rebuilt artifacts. Historical Phase 14 Chrome, Edge and Brave evidence applies to its tested behavior and earlier package, not a fresh signoff on the divergent rebuild.

## Commands and fresh outcome

| Command | Outcome | Evidence |
| --- | --- | --- |
| `npm run typecheck` | Pass, exit 0 | [TypeScript log](evidence/typecheck.log) |
| `npm run lint` | Pass, exit 0 | [ESLint log](evidence/lint.log) |
| `npm run format:check` | Fail, exit 1 on the corrected invocation. Prettier reported 57 source, configuration and documentation files. | [Prettier log](evidence/format-check.log) |
| `npm run test:coverage` | Pass, 187 tests in 10 files, zero skipped. Core function coverage 278/296 or 93.92%, above the 85% gate. Nested V8 range coverage 518/687 or 75.40%, across 27 engine files. | [Vitest and coverage](evidence/test-coverage-retry.log) |
| Python 3.14.11 `pytest -q -p no:cacheprovider backend/tests` | Pass, 10 tests. `SKYPATRA_ENV=test`. The isolated interpreter put the audit copy first on its module path. | [Pytest log](evidence/pytest.log) |
| Python 3.14.11 `-B -m pip check` | Pass, no broken requirements in the installed test environment. | [Python environment check](evidence/pip-check.log) |
| `npm run build` and `npm run build:all` | Both pass. Default Chrome and all five explicit targets emitted. | [Default build](evidence/build.log) · [Build matrix](evidence/build-all.log) |
| Python 3.14.11 `-B scripts/package-browsers.py` | Pass after the five target build completed. Independent SHA-256, ZIP integrity, manifests and asset checks passed for both fresh and retained archives. Fresh and retained package contents differ in all five targets. | [Packager](evidence/packaging-retry.log) · [Checksums compared](evidence/artifact-verification.log) · [Chrome member diff](evidence/artifact-diff.log) |
| `npm audit --json` | Pass, zero known JavaScript advisory findings, 234 total in its audit metadata. The log also contains npm's upgrade notice. | [npm audit](evidence/npm-audit.json) |
| `python -B -m pip_audit --no-deps --disable-pip -r backend/requirements.txt --cache-dir <audit-cache>` | Pass, no known advisory findings for the pinned Python runtime list. | [Python advisory audit](evidence/pip-audit.log) |
| `python -B scripts/secret-scan.py` | Pass, zero unreviewed directory findings. Git history was unavailable. | [Gitleaks output](evidence/gitleaks.log) |
| `python -B -c "from semgrep.console_scripts.pysemgrep import main; main()" scan --metrics=off --disable-version-check --error --config scripts/security-rules.yml extension/src security backend` | Pass, zero findings from the three rules over 69 targets. | [Semgrep output](evidence/semgrep.log) |
| Local Render schema validation and Python 3.14.11 Uvicorn production-style startup | Pass against Render's retained official JSON schema. Bound loopback with the Blueprint's worker, timeout and proxy settings. Health, service info and rule version returned 200. Optional artifacts without configured files correctly returned 404. Startup to health 5.556 s. | [Schema evidence](evidence/render-schema.log) · [Loopback output](evidence/loopback-health.log) |
| `npm run benchmark` and `npm run benchmark:quality` | Both completed. Maximum-length synthetic case p95 116.697 ms during concurrent audit activity. The quality runner measured 450 samples and p95 of 1.655 ms for its different workload. | [Engine benchmark](evidence/benchmark.log) · [Quality benchmark](evidence/benchmark-quality.log) |
| Vite SSR bundles of `scripts/site-benchmark.ts` and `scripts/site-corpus.ts`, executed locally with Node | Both completed. The independent corpus was checksum-verified using the copy from Phase 13. Result was 188 TP, 100,757 FN, 0 FP, 134,850 TN, with 49,196 HTTPS phishing misses. No URLs were fetched. | [Synthetic benchmark](evidence/site-benchmark.log) · [Independent corpus](evidence/site-corpus.log) |
| `node <workspace>/node_modules/@playwright/test/cli.js test --reporter=line` | Initial bundled Chromium full suite recorded 1 pass and 4 failures. See below. | [Initial full suite](evidence/chromium.log) |
| `node <workspace>/node_modules/@playwright/test/cli.js test tests/e2e/extension.spec.ts --output <short-root> --reporter=line` | One pass for the retained Chrome ZIP and one for the audit rebuild. Both tested the full offline main flow, including audit history, popup, dashboard and settings. | [Retained retest](evidence/chromium-retained-retest.log) · [Rebuilt retest](evidence/chromium-rebuilt-retest.log) |
| `node tests/firefox-smoke.mjs` | Pass, Firefox 162.0.2 with rebuilt 0.14.0. Uses the packaged extension, verifies offline redaction, popup and settings and confirms no default site grants. | [Firefox smoke](evidence/firefox.log) |
| `python -B tests/firefox_smoke.py` | Fail, legacy GeckoDriver path received HTTP 500 at the extension URL navigation and reported it was not allowed in that context. | [Legacy Firefox error](evidence/firefox-geckodriver.log) |

The first PowerShell wrapper did not execute the three colon-named npm scripts because its Windows log paths used colons. The first packager attempt then lacked target builds. The corrected wrapper ran each command. The first coverage launch also lacked a snapshot-local Vitest entry point. A junction from scratch to the installed Vitest module resolved that tooling dependency without editing application files. These launch failures are command attempts and add no test cases to the totals.

## Initial Chromium observations

1. The composer case did not observe the expected `Protection disabled` status before its 5,000 ms assertion ended.
2. Audit Logs displayed `Audit history is unavailable` while audit history was off. The test expected `No inspections saved.` Both short-profile targeted retests passed. The cause of the initial failure was not established.
3. The page-check case produced multilingual observations and then hit its 90,000 ms case limit.
4. The performance case logged ready controls and then hit its 30,000 ms case limit.
5. The offline restart and settings case passed.

## Fresh test count and serial suite

The fresh case count includes Vitest, Pytest, Playwright and each Firefox harness. Lint, formatter, package checks, advisory calls and harness launches that collected no cases are command outcomes only. Individual API requests and fixture rows are not double-counted as cases. A repeated case is an execution attempt and is counted again only in the execution totals.

The short-profile serial run `node <workspace>/node_modules/@playwright/test/cli.js test --output <short-root> --reporter=line` passed all five cases without source changes. Across all counted executions, **206 passed and 5 failed** out of **211 attempts**. The four initial Chromium failures all passed on retest. Across 204 distinct cases, **203 passed by the end and one still failed**, the legacy Firefox GeckoDriver path. No executed-suite skips were reported. The changing run outcome warrants reliability follow-up. [Serial Chromium evidence](evidence/chromium-serial-retest.log)

## Not executed or unavailable

Ten tracked verification groups were outside fresh execution. Historical evidence is identified separately.

1. Fresh full installed Chrome, Edge and Brave matrices on the exact audit rebuild. Prior Phase 14 logged five per browser on the earlier candidate.
2. Opera runtime. The package was checked. No usable Opera browser binary was found in the inspected installation paths.
3. Current Chrome 120 minimum-version matrix.
4. Native permission and revoke controls, OS notifications, real clipboard, and full keyboard and screen-reader checks.
5. Authorized present-day live AI provider and enterprise tenant tests.
6. Seven calendar days of cohort observation.
7. Project-bound Render TLS, cold start, ingress, monitoring and rollback.
8. Approved live threat-feed delivery, licensing and publisher operations.
9. Connected GitHub Actions, Git history scan and artifact approval.
10. Developer Dashboard submission, account eligibility and Store review.

No actual malicious pages or live provider prompts were requested by this audit. Build inputs and original artifact files were kept unchanged.
