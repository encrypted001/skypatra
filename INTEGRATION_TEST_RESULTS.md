# SkyPatra AI integration test results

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
