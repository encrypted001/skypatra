# SkyPatra AI implementation progress

## HTTPS detection and feed follow-up · 28 December 2026

- Fixed missing corroboration for HTTPS lookalikes and verified before/after policy results on both frozen corpora.
- Evaluated a separate domain-disjoint lexical model. Its held-out recall improved and remained below the beta gate.
- Aligned operator and browser hostname normalization, bounded feed download time, and added digest and expiry validation for signed reputation.
- Verified the required GitHub status check, branch restrictions and Dependabot controls. The existing Free Render service is healthy. [Integration evidence](INTEGRATION_TEST_RESULTS.md)

## GitHub and Render re-audit · 28 December 2026

- Verified the public `encrypted001/skypatra` repository and its `main` remote. Secret scanning and push protection are enabled. No branch protection, active ruleset, or release tag was found.
- Verified the dedicated Render Free metadata service, its GitHub source and deployed commit. The extension completed a real metadata check with an isolated test grant. Optional signed routes returned HTTP 404 because an approved snapshot is still pending.
- Changed the Firefox smoke harness to use the initial browser tab after hosted BiDi timed out opening a second tab. Added a regression for denied metadata permission and a workflow artifact containing release hashes and provenance.
- Hosted CI passed for `80585fe`. Rebuilt the five 0.14.0 ZIPs from that revision and matched the hosted SHA-256 and file manifests. The canonical ZIPs and build provenance are under `releases/canonical-0.14.0-80585fe`. [Hosted run](https://github.com/encrypted001/skypatra/actions/runs/52263497510)
- Reproduced the independent URL benchmarks without visiting the listed sites. The trained manual cue and the warning policy remain below acceptance thresholds. The [integration test record](INTEGRATION_TEST_RESULTS.md) tracks the current evidence.

## Resume checkpoint

### Final pending integration review

- The SkyPatra-only Blueprint passed schema validation. The existing AI Sentinel service and repository are excluded. No GitHub synchronization or deployment was performed.
- Added URL token redaction, credential failure backoff and CERT Polska freshness checks. Verified the public CERT Polska response without publishing or installing a list.
- Ran independent offline comparisons on 255,795 labeled URLs. The trained review model improved recall but failed the acceptance gate. No automatic blocking policy change was made.
- Added controlled permission denial coverage and a release manifest generator. The [latest validation record](INTEGRATION_TEST_RESULTS.md) includes the final browser rerun status and unresolved native checks.

### Autonomous integration follow-up

- The optional metadata client checks health first, handles startup HTML and gateway failures, and limits wake attempts to 85 seconds. Threat downloads run outside the local website queue. A revoked signing key invalidates pending updates.
- The FastAPI reputation endpoint serves the signed bulk snapshot without receiving browsing URLs. The client falls back to the legacy path only on 404. A bounded file cache observes artifact replacement.
- Operator adapters prepare reviewed, unsigned candidates from URLhaus, PhishTank and CERT Polska. No live source is enabled. The local review model is limited to manual page checks.
- The [integration queue](INTEGRATION_TRACKER.md) records current verification and external dependencies. No public deployment or release was made.
- Completed 192 unit tests, 16 Python tests, a loopback signed reputation round trip, static checks and dependency audits. All five ZIPs matched their build folders and checksum manifest. The [test record](INTEGRATION_TEST_RESULTS.md) records browser results and remaining native checks.
- Chromium, Chrome, Edge and Brave passed five tests each. Firefox 162.0.2 passed its separate smoke harness. The next checkpoint requires a confirmed GitHub repository, approved hosted target and independent detection evidence.

### 28 December 2026

- **P0-03** · The retained Chrome and Firefox 0.14.0 ZIPs matched the published local checksums and their unpacked file sets byte for byte. Both Chromium tests passed using fixture permissions. The composer test checked dialog names and keyboard navigation. The page test checked evidence handling. Axe found zero violations on the initial dashboard and popup views. Native prompts, assistive technology and signed-in layouts still require validation.
- **P1-03** · The supported Node smoke harness passed with Firefox 162.0.2 on the retained build. It verified offline redaction, popup readiness and preference persistence across navigation.
- **P2-02** · Three fresh-profile Chromium runs used the same retained Chrome package. The [load report](LOAD_TEST_REPORT.md) records startup, readiness, idle task time and heap measurements. Owner approval of the proposed budgets remains open.

### Earlier work

The prior saved evidence is the Phase 14 audit. The three named tracker files were absent from the workspace, so this checkpoint was reconstructed from the audited task list. Phase 14's prior build, audit and tests remain historical evidence. This continuation records targeted local changes, new test evidence and the work still requiring external inputs.

## Local work

- **P0-01** · Unified warning decisions across live navigation, page checks and the offline evaluator. Added precision, recall and false-positive rate output. The frozen PhiUSIIL rerun reproduced 188 warnings among 100,945 labeled phishing URLs, no warnings among the 49,196 HTTPS phishing URLs, and no false positives among 134,850 benign HTTPS URLs. The targeted Vitest run passed 6 tests and type checking passed. No weights or thresholds were tuned. Proposed acceptance criteria and narrower Store wording are documented. Owner approval and new holdouts remain open.
- **P0-04** · Limited Tailwind scanning to application inputs and set stable ZIP metadata. Two independent directories, one with unrelated Tailwind examples, produced matching SHA-256 digests for all five archives. The check used Python 3.14.11 and local, already-installed dependencies. Retained release ZIPs were untouched. Git and CI provenance remain open.
- **P0-05** · Clarified the draft distinction between indicators, an exact list match, and assurance of site safety. Public privacy and support links and publication approval remain open.
- **P1-01 and P1-02** · Added bounded history-read retry and explicit recovery controls. Added a repair alarm before rules changes and startup reconciliation so browser rules can converge to committed settings after interruption.
- **P0-02 and browser regressions** · Two Chromium tests passed for history recovery, storage and UI rollback after a simulated rule update failure, normal expiry, signed key rotation, withdrawal and offline page checks. The live feed remains unconfigured.
- **P0-04 final candidate** · After functional changes, two new build roots again produced identical ZIP bytes for all five browsers. A separate check verified that every candidate contains the current embedded Limited Use paragraph and that the five retained release digests still match. Final local packages are under `test-results/resume-final/a/candidate/`.
- **P1-03** · The active-source format check is green and is called by the verification workflow. Historically archived reports remain outside the application formatting scope. The workflow and README identify the supported Node Firefox harness. Legacy GeckoDriver remains available as a historical script.
- **P2-01** · All five browser guides now reference the 0.14.0 retained candidate, with Opera runtime evidence marked open. The build guide documents a separate candidate output directory.
- **Final local static and unit checks** · ESLint, TypeScript, and 188 Vitest tests passed.
- **P1-02 restart evidence** · A fresh Chromium regression seeded a stale managed rule in a disposable profile after turning blocking off, restarted the browser, and verified that the worker removed the rule. The same case covered rollback, normal expiry, key rotation and withdrawal. Physical suspend and native revocation remain outside the controlled run.
- **P2-02 engine measurements** · Two standalone Windows runs with Node 24.11.0 and 250 measurements per case produced 47.062–55.993 ms p95 for 32,768-character inspection. The detection stage measured 46.815–55.383 ms p95, while redaction measured 0.202–0.291 ms p95. Peak process RSS for this scenario was 143.55–144.05 MiB. Detection is the main cost center. Retain a provisional smoke target of 100 ms p95 and 200 MiB peak RSS for this fixture on the same host class, subject to owner approval. These results do not establish field latency or a release SLA.
