# SkyPatra AI integration test results

## Hostname feed and public release checklist · 29 December 2026

**Public release remains NO-GO.** The private operator streams URLhaus's hostname-only export. It validates media type, encoding, record shape and completeness, and retains only reviewed exact matches and aggregate cache metadata. It honors the five-minute provider interval and Retry-After. A private check can retry one transient network failure after cooldown. [Official export options](https://urlhaus.abuse.ch/api/#hostfile)

The official RPZ serves DNS policy consumers. The host file fits SkyPatra's exact-host review workflow without importing URL-level or DNS policy data. The private CLI accepts `urlhaus - <operator-directory> --private-check` and uses `URLHAUS_AUTH_KEY` from the operator process environment. It emits aggregate counts only. [Protected CI](https://github.com/encrypted001/skypatra/actions/runs/52532337404)

| Check | Result | Evidence |
| --- | --- | --- |
| Streaming URLhaus parser and cooldown | PASS offline | Fixture tests verified counts, hostname normalization, reviewed-host deduplication, timeout retry, HTTP 429 and fail-closed handling of malformed or truncated bodies. |
| Live URLhaus hostname parsing | PASS | A fresh, authenticated private request parsed 565 records and downloaded 16,771 bytes in 1.85 seconds. Content-Length matched exactly and the final record was valid without a trailing newline. The process exited with code 0 and published zero hosts. |
| CERT Polska live refresh | PASS for one refresh | The authorized empty-selection refresh validated source timestamp `1798551310` with 199 seconds of freshness remaining. An earlier request timed out. Continuous publication remains open. |
| Malicious-site detection | PASS offline / FAIL release gate | Controlled page and reputation fixtures passed. The last frozen HTTPS warning rerun caught 3 of 5,705 and 36 of 49,196 phishing URLs, with zero observed false positives. |
| Chrome, Edge and Brave | PASS offline | All three ran seven tests against the existing build. Native prompts and signed-in provider checks remain open. |
| Backend regression and rate limit | PASS offline | 32/32 Python tests passed. Coverage includes rate limiting, signed expiry, malformed final lines, missing or interrupted framing, Content-Length mismatches and the private check's fresh request. |
| Render startup cleanup | PASS | Free service revision `22310da` removed the startup diagnostic. Health, status and rules version returned HTTP 200. Both reputation aliases returned HTTP 200 with zero hosts. |
| PhishTank | BLOCKED | API access and redistribution permission requested from Cisco Talos. |
| Public threat-feed distribution | BLOCKED | Distribution remains disabled pending provider redistribution rights, reviewed hosts and publication approval. |

## URLhaus private verification · 29 December 2026

**Retry on Render Free, commit `8964433`.** The backend passed local key validation and received HTTP 200 from the authenticated export at 12:42:34 UTC. The 90-second deadline expired at 12:44:03 UTC before a validated record count was available. HTTP success confirms the response headers only. Live parsing failed to complete. The service was live at 12:44:04 UTC. Both reputation routes returned zero entries and health and metadata returned HTTP 200. The 87 retry log messages contained no credential markers or export paths. The private check is time-limited and public URLhaus distribution remains disabled. [Retry CI](https://github.com/encrypted001/skypatra/actions/runs/52522318144)

Render Free deployed `320dbcd` on SkyPatra only. The private startup check reached the network path after validating `URLHAUS_AUTH_KEY` locally. At 12:36:59 UTC it reported `timeout` after the 30-second request budget. The service completed startup and served health and metadata. This attempt did not establish authentication or live CSV parsing. [Required CI](https://github.com/encrypted001/skypatra/actions/runs/52521307383)

The 30 backend tests passed. Offline fixtures exercised authenticated request construction, invalid key rejection, HTTP 401, 403, 429, redirects, timeouts, CSV filtering and reviewed-host deduplication. A separate startup test verified the time window and repeat guard. The repository credential scan returned zero unreviewed findings. Six public routes and 100 recent service log messages showed no credential markers or export paths. Both reputation routes returned zero entries. Public URLhaus distribution remains disabled. [URLhaus API](https://urlhaus.abuse.ch/api/)

## CERT Polska JSON · 28 December 2026

The operator parsed 129,541 records from the official JSON feed and retained only cache metadata and an empty reviewed selection. The source-derived candidate expired at 10:15:11 UTC. The adapter rejected a later response aged 321 seconds. Fixture tests covered removal, relisting, calendar expiry and conditional cache freshness. [Source policy](THREAT_FEED_SOURCES.md)

Three scheduled retries rejected stale responses. A separate read-only request with cache revalidation at 14:35:34 UTC parsed the 14:35:10 UTC revision with 266 seconds remaining. This diagnostic left the operator cache unchanged. Reliable refresh timing remains open.

Render Free deployed `334ea2c`. Both reputation routes returned HTTP 200 for a separate operator-signed empty withdrawal valid until 29 December 2026 at 14:20:02 UTC. The extension client verified the local signature, rejected tampering and cleared a synthetic match. The withdrawal carries zero domains and expires independently of the feed. Local tests passed 22 Python and 194 JavaScript cases. [Hosted CI](https://github.com/encrypted001/skypatra/actions/runs/52313815725)

## HTTPS detection and feed follow-up · 28 December 2026

**Private beta remains NO-GO.** In the baseline, PhishDataset had 5,535 HTTPS phishing URLs with zero indicators and 169 with one. PhiUSIIL had 48,361 with zero and 835 with one. Neither had a baseline HTTPS phishing URL with multiple indicators below the score threshold. Lowering the score alone would recover none of the baseline misses. The offline corpora have URL labels only, without page evidence or a loaded reputation snapshot.

The revised policy recognizes brand claims in URL user information and explicit sign-in paths on lookalike hosts. It associates Unicode variants with the correct brand, selects the strongest brand evidence, handles the known two-label brand suffixes, and treats `github.io` as shared hosting. Popup, navigation and imported lists agree on canonical hostname normalization. The warning threshold and exact-host blocking rules still apply.

| HTTPS warning | TP | FP | TN | FN | Precision | Recall | F1 | FPR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| PhishDataset before | 1 | 0 | 9,689 | 5,704 | 100% | 0.018% | 0.035% | 0% |
| PhishDataset after | 3 | 0 | 9,689 | 5,702 | 100% | 0.053% | 0.105% | 0% |
| PhiUSIIL before | 0 | 0 | 134,850 | 49,196 | Undefined | 0% | 0% | 0% |
| PhiUSIIL after | 36 | 0 | 134,850 | 49,160 | 100% | 0.073% | 0.146% | 0% |

### Offline lexical model

The [runner](scripts/evaluate_https_model.py) fit on 10,539 PhishStorm rows and selected a threshold on 3,274 ISCX-URL2016 rows under a 1% validation false-positive ceiling. Public Suffix List grouping excluded 1,658 training rows and 90 validation rows with cross-split domain overlap. The runner removes duplicate URL identities and conflicting labels and recalculates features from the URL field. Neither HTTPS holdout was used for fitting or selecting the threshold. Their deduplicated model denominators differ from the full policy rerun above. No listed website was visited. [Transfer corpora](https://zenodo.org/records/23338781) · [Public Suffix List](https://publicsuffix.org/list/)

| Offline model | TP | FP | TN | FN | Precision | Recall | F1 | FPR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ISCX validation | 115 | 2 | 220 | 2,937 | 98.29% | 3.77% | 7.26% | 0.90% |
| PhishDataset HTTPS holdout | 615 | 12 | 9,677 | 5,052 | 98.09% | 10.85% | 19.54% | 0.124% |
| PhiUSIIL HTTPS holdout | 5,421 | 8 | 134,841 | 42,918 | 99.85% | 11.21% | 20.16% | 0.006% |

On the same deduplicated holdouts, the existing manual cue recalled 0.688% and 0.614%. The candidate's recall falls short of the 80% gate. The experimental weights are outside the shipped extension.

### Feed, backend and regression evidence

- CERT Polska returned HTTP 200 with 129,544 unique normalized hostnames, zero invalid rows and 148 seconds of remaining freshness. This was a read-only probe. Live URLhaus and PhishTank still require operator access and approved data-use scope. CERT Polska's refresh and withdrawal requirements exceed the browser's hourly manual and daily automatic update cadence. [CERT Polska](https://cert.pl/en/warning-list/)
- A disposable FastAPI instance served a signed `.example` fixture through both reputation endpoints. The extension verifier accepted the correct signature, rejected a tampered signature, and cleared matches on expiry and signed withdrawal. Health remained 200. The backend checks digest and time window on delivery, including cache hits.
- The existing Free Render deployment at `778ecc3` returned HTTP 200 on health and metadata. The first health request took 18 seconds and warm metadata requests about 0.5 seconds. Both reputation aliases returned 404 without an approved hosted envelope. The deployed revision predates the new expiry guard. [Live health](https://skypatra-ai-metadata-0tqa.onrender.com/health)
- Local checks passed 194 JavaScript tests, 20 Python tests and seven Chromium Playwright tests. Security function coverage was 293/314 (93.31%). Type checking, formatting, lint and the credential scan passed. The hosted PR ran Chromium, Firefox, backend, build, package, advisory, secret and static checks before protected merge. [Hosted PR run](https://github.com/encrypted001/skypatra/actions/runs/52269289829)
- GitHub verified strict protection on `main`, including the Actions `verify` job, administrator enforcement and blocks on force pushes and deletion. Secret scanning, push protection, Dependabot alerts and Dependabot security updates were enabled. The open Dependabot alerts query returned no entries. [Integration pull request](https://github.com/encrypted001/skypatra/pull/1)

## GitHub and Render re-audit · 28 December 2026

| Check | Current evidence |
| --- | --- |
| GitHub | Verified `encrypted001/skypatra`, the public repository and the local `origin/main` tracking branch. GitHub reported administrator access, secret scanning and push protection enabled, no default-branch protections or active rulesets, and no release tags. |
| Render source | The dedicated Free Python service deploys `encrypted001/skypatra` from `main` at `778ecc3944d7b0dd5f041e89defd7dfb215cb925`. Root directory is `backend`. The build installs `requirements.txt` and runs `pip check`. Uvicorn starts `main:app` on `0.0.0.0:$PORT`. The prior mismatch was a separate AI Sentinel repository and service. [Skypatra Blueprint](https://dashboard.render.com/blueprint/exs-dcp29savcj2c73a7dl2g) |
| Live metadata | HTTP redirected to HTTPS with 301. Health, status and rules version returned 200. The production extension showed Available and ruleset 5.0.0 with a host grant declared in a disposable fixture profile. Unlisted web origins and unlisted extension preflight returned 403. The limiter returned 429 with `Retry-After: 60` after 60 successful requests. Health stayed 200 and the metadata route recovered after the window. [Health endpoint](https://skypatra-ai-metadata-0tqa.onrender.com/health) |
| Signed updates and database | Hosted reputation, legacy threats and signed rules returned 404. No live artifact was installed. Local regressions cover signature verification, rotation, withdrawal, expiry, cache, deduplication, storage rollback and offline behavior. |
| Live source boundaries | CERT Polska returned 200 via HTTPS. The response contained 129,541 unique normalized hostnames, no invalid rows and about 90 seconds of remaining freshness. No hostnames were retained or visited. Payload authenticity was limited to TLS and no snapshot was installed. No authorized URLhaus or PhishTank key was available to the operator process. [CERT Polska](https://cert.pl/en/warning-list/) · [URLhaus](https://urlhaus.abuse.ch/api/) · [PhishTank](https://phishtank.org/developer_info.php) |
| Local regression | 193 JavaScript unit tests and 18 Python tests passed. Security function coverage was 286/306 (93.46%). Types, lint, format, Python compilation, npm and Python advisory checks, Gitleaks and the three local Semgrep rules passed. |
| Browser fixtures | Chrome, Edge and Brave passed 7/7 each. Bundled Chromium passed the six existing cases and the new denied-metadata case in the focused permissions run. Firefox 162.0.2 passed the revised smoke test. Native prompt decisions and signed-in provider behavior remain manual. |
| Hosted verification | Run 52263497510 succeeded for `80585fe96dcebf5fe395264c156a4fff359bb7f8`. The hosted job passed seven Chromium tests, Firefox 162.0.1 smoke, 18 Python tests, the production builds, dependency audits, the credential scan and three Semgrep rules. [Hosted run](https://github.com/encrypted001/skypatra/actions/runs/52263497510) |
| Release provenance | Five retained ZIPs passed their recorded SHA-256, ZIP integrity and version checks. The new local 0.14.0 candidates were built from the committed source with checkout conversion disabled. Using classic zlib 1.3.1 produced byte-for-byte agreement with all five hosted ZIP digests and all 146 member digests. Package scans passed. The Chrome ZIP SHA-256 is `dc4f722ac65875ac471a97574ac955a64b12ab3e0ff881fef693de7f526abb53`. Candidate ZIPs stayed local. [Hosted manifest and checksums](https://github.com/encrypted001/skypatra/actions/runs/52263497510/artifacts/18036119857) |
| Independent detection | Reproduced the two frozen URL datasets below without visiting URLs. HTTPS warning recall was 0.018% and 0%. The trained manual cue returned 0.438% and 0.185% recall, with 89.22% precision on the PhiUSIIL HTTPS subset. The proposed recall and precision gates failed. Controlled page, blocking, evidence and URL redaction tests passed. |

## Historical validation checkpoints

## Final validation checkpoint

The updated 0.14.0 candidate passed 193 unit tests and 18 Python tests. Security function coverage was 286/306 (93.46%) and nested V8 range coverage was 528/700 (75.43%). Types, lint, formatting, Python compilation, dependency consistency and the SkyPatra Free Blueprint schema passed. npm and pip-audit reported zero known vulnerabilities. Gitleaks reported zero unreviewed findings. Semgrep reported zero findings in 72 targets under three rules.

The original five integration candidates passed checksum and content verification before rebuilding for the URL redaction fix. The five new candidates passed the same checks. Direct Gitleaks scans passed for all five unpacked builds. ZIP content checks found no tested fixture markers, operator credential variables or AI Sentinel endpoint references. The [artifact manifest](releases/final-validation-0.14.0/ARTIFACT_MANIFEST.json) records per-file hashes and explicitly null commit and workflow run fields. GitHub Actions execution remains unverified.

Chromium, Chrome, Edge and Brave passed all 24 tests, six per browser, including the new denial test. Firefox 162.0.2 passed the offline smoke test. The browser-managed host revocation check runs in the composer suite. An unmodified optional host request stayed pending in headless Chromium for 12 seconds. The separate denial fixture returned false and confirmed that no grant or registered script survived reload. Native prompt interaction requires a desktop session.

The original inspection missed a fragment token and a percent-encoded parameter name. Tests now cover both, malformed escapes, preserved neighboring parameters and safe labels. Fifteen known provider and brand origins produced zero warnings and zero review cues in an offline sanity check. The site fixtures tested scoring, local evidence, blocking and recovery without navigating to malicious URLs.

### Independent URL evaluation

The balanced PhishDataset workbook and UCI PhiUSIIL archive were evaluated offline. All 255,795 rows were parsed. No listed website was visited. The two datasets use opposite label conventions. The evaluator mapped them explicitly. This comparison covers URL-only evidence and does not measure page inspection or signed-list blocking.

| Dataset and decision | TP | FP | FN | TN | Precision | Recall | F1 | FPR | FNR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| PhishDataset warnings | 40 | 1 | 9,960 | 9,999 | 97.56% | 0.400% | 0.797% | 0.010% | 99.600% |
| PhishDataset model | 64 | 1 | 9,936 | 9,999 | 98.46% | 0.640% | 1.272% | 0.010% | 99.360% |
| PhishDataset HTTPS warnings | 1 | 0 | 5,704 | 9,689 | 100% | 0.018% | 0.035% | 0% | 99.982% |
| PhishDataset HTTPS model | 25 | 0 | 5,680 | 9,689 | 100% | 0.438% | 0.873% | 0% | 99.562% |
| PhiUSIIL warnings | 188 | 0 | 100,757 | 134,850 | 100% | 0.186% | 0.372% | 0% | 99.814% |
| PhiUSIIL model | 279 | 11 | 100,666 | 134,839 | 96.21% | 0.276% | 0.551% | 0.008% | 99.724% |
| PhiUSIIL HTTPS warnings | 0 | 0 | 49,196 | 134,850 | Undefined | 0% | 0% | 0% | 100% |
| PhiUSIIL HTTPS model | 91 | 11 | 49,105 | 134,839 | 89.22% | 0.185% | 0.369% | 0.008% | 99.815% |

The combined decision matched the model counts on both datasets. The model uses seven binary URL features, a learned intercept and trained logistic regression coefficients. Its limited improvement does not meet the proposed HTTPS thresholds. It remains a manual review cue. The balanced sample and UCI dataset have different class proportions. Precision should not be extrapolated to real traffic.

The balanced workbook SHA-256 is `58e4654e5e10587f297a258d7b7374b609752fabe90668917f511223e8655603`. The UCI archive SHA-256 is `0a639fd03aea6308c5b1c10c92aa23c2ce1505447a9137271865cd0badc9a59a`. [ESDAUNG PhishDataset](https://github.com/ESDAUNG/PhishDataset) · [PhiUSIIL, Prasad and Chandra](https://archive.ics.uci.edu/dataset/967/phiusil-phishing-url-dataset)

### Live feed boundary

CERT Polska returned HTTP 200 over verified HTTPS. At 08:39:03 UTC the server reported a modification time of 08:35:07 UTC. The five-minute window had 64 seconds remaining. All 129,539 entries normalized successfully and were unique. Only aggregates were retained. TLS authenticates the transport. The response has no independently verified operator signature. A separate signed snapshot and reviewed host list remain necessary. [CERT Polska](https://cert.pl/en/warning-list/)

The adapter rejects stale responses, prevents stale cache renewal and backs off after credential failures. These paths passed mock tests. No credentials were available for URLhaus or PhishTank. No live list was installed or used for automatic blocking.

## Earlier integration checkpoint

28 December 2026 · Windows · Node 24.11.0 · Python 3.14.11 for backend execution

| Check | Evidence |
| --- | --- |
| Unit tests | 192 passed across 10 suites. Security functions covered 284/304 (93.42%), above the 85% gate. Nested V8 ranges covered 522/694. The notification fixture passed after using the real preference serializer. It covers consent, permission, separate service preferences and the shared one-minute cooldown. |
| Backend and feeds | 16 passed. The first sandboxed temporary-directory run failed with Windows access denied. A fresh directory with local process permission passed. Fixtures cover credential gates, redirects, deduplication, conditional requests, rate limits, artifact replacement and malformed responses. |
| FastAPI startup | The Blueprint command used loopback instead of a public bind. Health, status and rules version returned 200. Exact-origin CORS and preflight passed. Unrelated origins were denied. Missing signed artifacts returned 404. |
| Client round trip | The real metadata and reputation client used a test-only transport mapping from a synthetic HTTPS origin to loopback. An ephemeral P-256 key signed one synthetic malware hostname. The client verified the snapshot, matched the host locally and removed the match at expiry. |
| Recovery | Simulated startup HTML cleared after one minute. The client rejected persistent gateway failures at the deadline. An in-flight download allowed local site requests and was rejected after key removal. |
| Static validation | TypeScript, ESLint, Prettier, Python compilation, pip check and Render's published Blueprint schema passed. Semgrep ran three rules across 70 targets with zero findings. Windows required loading the installed pywin32 support directory. |
| Advisory checks | npm reported zero vulnerabilities. The Python runtime lock returned zero known vulnerabilities. The embedded interpreter lacked venv, so pip-audit ran under the full Python 3.14.4 environment with pinned requirements and no dependency resolution. |
| Credentials | Gitleaks reported zero unreviewed findings using the existing fixture baseline. |
| Production packaging | Five builds passed manifest, file, icon and archive validation. Every ZIP matched the corresponding unpacked build and its SHA-256 entry. |
| Chromium | 5/5 passed. Browser, offline inspection, page security, performance and restart tests. |
| Chrome | 5/5 passed with DevTools unpacked installation. |
| Edge | 5/5 passed. |
| Brave | 5/5 passed. |
| Firefox | Firefox 162.0.2 passed the supported smoke harness. |
| Opera | Build and archive verified. Runtime evidence pending. |

The Playwright checks use isolated profiles, controlled pages and synthetic values. They cover multiple tabs, local storage, provider adapters, redaction, page review, temporary blocking, rollback and restart. The browser fixture grants are temporary. Native consent and account evidence remain open.

The manual review model reached 83.33% accuracy, 90% precision, 75% recall and 81.82% F1 across 24 synthetic URL cases. The model's p95 was 0.00812 ms per URL. The independent HTTPS result for the warning policy remains zero detections among 49,196 labeled phishing URLs. See the [model evaluation](ML_EVALUATION_REPORT.md).

The separate inspection benchmark measured 450 samples at 0.344 ms median and 0.668 ms p95. Data-category precision was 87.5%, recall 77.78% and F1 82.35%. Threat-category precision was 100%, recall 75% and F1 85.71%. These are controlled fixture results.

The connected Render service named ai-cybersecurity-extension responded over HTTPS but failed SkyPatra's API contract. There is no verified live SkyPatra endpoint. [Render audit](audit/RENDER_INTEGRATION.md)
