# Remaining implementation roadmap

**14 tasks** are listed below, including one unestimated optional task. The 13 scoped tasks total **22–44 engineer-days** before external wait, review and the separate seven-calendar-day beta observation. Estimates are planning ranges for the current evidence and exclude implementation of unspecified post-14 products. Where work shares a dependency, the task for that dependency owns the work and downstream tasks use its result. Authorizing the audit does not authorize implementation, deploying, contacting providers or submitting to the Store.

## P0 · Release blockers

### P0-01 · Establish detection acceptance and bounded wording

The held-out HTTPS subset produced zero URL warnings. Public phishing protection needs a defensible evidence threshold. Associated phase 12–13. Mixed. Estimated 3–6 engineer-days.

- **Files** · `security/siteRisk.ts`, `extension/src/pageSignals.ts`, `scripts/site-corpus.ts`, `THREAT_FEED_SOURCES.md`
- **Dependencies** · Owner risk acceptance, frozen licensed labeled sets
- **Outcome and acceptance** · Produce repeatable recall, precision and false-positive figures for separate URL, page and feed paths. Set acceptance targets before tuning and qualify claims to the passed scope.
- **Verification** · Offline frozen HTTPS/multilingual corpus, fixture regression, host false-positive corpus

### P0-02 · Approve a legally redistributable feed and signer

The default list is empty and live provenance and reliability remain unverified. Associated phase 12–14. Manual dependency, automated validation. Estimated 2–4 engineer-days.

- **Files** · `THREAT_FEED_SOURCES.md`, `THREAT_INTELLIGENCE_ARCHITECTURE.md`, `security/intelligence.ts`, `extension/src/siteService.ts`
- **Dependencies** · Rights owner, reviewed source, verified signer and approved test origin
- **Outcome and acceptance** · Record use rights, origin and signer ownership. Demonstrate fresh signed data, rotation, withdrawal, clear empty state and safe rejection of malformed data.
- **Verification** · Controlled signing tests, staging import/expiry/rotation and freshness checks

### P0-03 · Run native desktop and authorized live provider acceptance

Fixture-only grants and composer markup cannot certify native permission prompts or signed-in layouts. Associated phase 5, 8–9, 13–14. Manual with automation. Estimated 3–5 engineer-days.

- **Files** · `tests/e2e/browser.spec.ts`, `tests/e2e/page-check.spec.ts`, `docs/AI_PLATFORM_COMPATIBILITY.md`, `BETA_TEST_PLAN.md`
- **Dependencies** · Consent to access test accounts and tenant, desktop OS/browser matrix
- **Outcome and acceptance** · Document native permission/revocation, clipboard, notifications, keyboard and screen-reader behavior. Validate advertised providers with authorized inert data and qualify unsupported configurations.
- **Verification** · Chrome, Edge, Brave native matrix, Chrome 120 baseline and accessible scripted smoke

### P0-04 · Recover source provenance and make candidate promotion reproducible

Verified retained and rebuilt ZIPs contain differences. No source commit and no connected CI witness are available. Associated phase 14. Mixed. Estimated 2–4 engineer-days.

- **Files** · `.github/workflows/security.yml`, `vite.config.ts`, `extension/src/styles.css`, `scripts/package-browsers.py`, `RELEASE_CHECKLIST.md`
- **Dependencies** · Approved project Git checkout and private CI permissions
- **Outcome and acceptance** · Bind one candidate SHA to reviewed source. Pin production build inputs and prove reproducibility or record intentional reproducible exceptions. Capture passed protected CI and history scan before promotion.
- **Verification** · Two clean builds in separate directories, member hash comparison, CI policy and history checks

### P0-05 · Approve and publish release disclosures and support materials

Store submission requires public disclosure inputs and accurate scoped claims. Associated phase 14. Manual. Estimated 1–2 engineer-days.

- **Files** · `CHROME_WEB_STORE_CHECKLIST.md`, `docs/PRIVACY_POLICY.md`, `PERMISSIONS.md`
- **Dependencies** · Owner identity and public URLs, P0-01 claim evidence, P0-03 native consent evidence
- **Outcome and acceptance** · Provide approved reachable privacy and support URLs, reviewed single-purpose language, disclosure selections and reviewer instructions.
- **Verification** · Manual Store draft review and public URL verification without submission

### P0-06 · Obtain approved hosted readiness evidence

No project service was identified in the authorized Render inventory. Free is subject to cold starts and ingress constraints. Associated phase 11, 14. Mixed. Estimated 2–4 engineer-days.

- **Files** · `render.yaml`, `backend/main.py`, `DEPLOYMENT_GUIDE.md`, `DISASTER_RECOVERY_GUIDE.md`
- **Dependencies** · Explicit staging/service authorization, selected target, P0-02 if testing live feed
- **Outcome and acceptance** · Verify TLS, origin policy, ingress rate and cold-start recovery, health, monitoring and rollback on approved staging. Document resource limits before production decisions.
- **Verification** · Authorized metadata-only smoke, cold-to-warm timing, rollback exercise and offline fallback

### P0-07 · Complete a seven-day controlled cohort

Current evidence is bounded local runs. A seven-day beta stage needs native controls and declared acceptance gates. Associated phase 14. Manual with automated checks. Estimated 1–2 engineer-days.

- **Files** · `BETA_TEST_PLAN.md`, `PRODUCTION_READINESS_REPORT.md`, `tests/e2e/release.spec.ts`
- **Dependencies** · P0-01, P0-03 and P0-04 as applicable, cohort owner and consent
- **Outcome and acceptance** · Run seven calendar days on approved builds and record crashes, unexpected grants, false warnings, expired lists and exit reasons. Close or explicitly scope each release blocker before promotion.
- **Verification** · Daily offline/restart and consent checks, sanitized incident log and cohort signoff

## P1 · Required functional and reliability improvements

### P1-01 · Diagnose intermittent audit history availability

The first Chromium matrix observed Audit history is unavailable, a composer status assertion failure, and page-check and performance case timeouts. Preserve isolation of local audit writes, capture timing and distinguish host or profile limits from product regressions. Associated phase 1, 6, 9, 14. Automatic. Estimated 1–3 engineer-days.

- **Files** · `extension/src/useAuditHistory.ts`, `extension/src/storage/audit.ts`, `tests/e2e/extension.spec.ts`
- **Dependencies** · Retained and rebuilt package traces, disposable short and long Windows profiles
- **Outcome and acceptance** · Produce a reliable startup history outcome in fresh and restarted profiles, especially when audit is off. If environmental, document the reproduction boundary.
- **Verification** · Repeat smoke across retained/rebuilt packages and profile paths, audit opt-in and persistence regression

### P1-02 · Harden timing and recovery of dynamic rules

The browser can suspend state processing while persisted rules remain active. Associated phase 12–13. Automatic. Estimated 2–4 engineer-days.

- **Files** · `extension/src/siteService.ts`, `extension/src/siteDatabase.ts`, `tests/e2e/page-check.spec.ts`
- **Dependencies** · Chromium and Firefox fixture builds
- **Outcome and acceptance** · Verify expiration, disable, revoke and restart reconcile effective rules and UI even after an interrupted update.
- **Verification** · Restart, clock change, revoke, transaction failure and expiry regression

### P1-03 · Make validation tooling green and explicit

Formatting failed across the inspected scope. Legacy GeckoDriver navigation failed while supported Firefox smoke passed. Associated phase 9–10, 14. Automatic. Estimated 1–2 engineer-days.

- **Files** · `package.json`, `.prettierignore`, `tests/firefox_smoke.py`, `tests/firefox-smoke.mjs`
- **Dependencies** · Agreed formatting scope and supported Firefox harness choice
- **Outcome and acceptance** · Explain or remove false workflow expectations with owner approval, repair the agreed validations and ensure supported checks pass cleanly.
- **Verification** · Formatter, Firefox smoke selectors and CI command smoke

## P2 · Usability, performance and product improvements

### P2-01 · Refresh compatibility guidance and verify Opera

Current Opera support documents point at the previous package and no usable Opera runtime was available. Associated phase 9, 14. Mixed. Estimated 1–2 engineer-days.

- **Files** · `docs/browsers/OPERA.md`, `docs/BROWSER_COMPATIBILITY.md`, `docs/BUILD_GUIDE.md`
- **Dependencies** · Supported Opera binary in a disposable environment
- **Outcome and acceptance** · Align archive/version guidance and publish scope backed by verified retained candidate behavior.
- **Verification** · Opera installation, popup, dashboard, offline restart and scope check

### P2-02 · Profile startup and maximum-length inspection cost

Prior isolated results and fresh diagnostics show variable timings above the old Phase 11 baseline. Associated phase 10–11. Automatic. Estimated 2–4 engineer-days.

- **Files** · `scripts/benchmark.ts`, `tests/e2e/performance.spec.ts`, `LOAD_TEST_REPORT.md`
- **Dependencies** · Controlled machine load and matched build configurations
- **Outcome and acceptance** · Capture matching samples, identify cost centers and agree realistic latency and memory budgets.
- **Verification** · Repeated benchmarks and matched cold popup/idle comparisons

### P2-03 · Resolve missing original visual acceptance inputs

The original approved dashboard reference files are unavailable. Associated phase 1, 6. Manual with optional automation. Estimated 1–2 engineer-days.

- **Files** · `DESIGN_SYSTEM.md`, `PHASE_STATUS.md`, `extension/src/App.tsx`
- **Dependencies** · Owner reference images or approval of current visual baseline
- **Outcome and acceptance** · Establish a reviewable reference and check critical navigation and accessibility surfaces.
- **Verification** · Owner visual review and screenshot regression checks

## P3 · Future options

### P3-01 · Evaluate deployable local ML, Gateway and Agent Access

The current roadmap deliberately defers these capabilities and there is no Phase 1–14 implementation obligation. Associated phase Post-14 optional. Manual decision, then automation. Estimate deferred.

- **Files** · `ROADMAP.md`, `extension/src/inference/contracts.ts`, `extension/src/App.tsx`
- **Dependencies** · Separate product decision, data/permission review and final scope
- **Outcome and acceptance** · Produce an approved scope before implementation. Estimate after acceptance criteria are defined.
- **Verification** · Prototype evaluation and privacy/permission review, if separately approved

The first implementation task recommended for approval is **P0-01**. Define the thresholds and release claims up front so later feed, native and cohort gates have a measurable target. P1-01 can be worked in parallel once separately authorized, particularly if the local audit-history symptom recurs.
