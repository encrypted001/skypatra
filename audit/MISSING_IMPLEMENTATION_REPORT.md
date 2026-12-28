# Missing, incomplete and placeholder implementation

| Finding | Classification | Evidence and effect |
| --- | --- | --- |
| Missing public privacy policy endpoint and owner-approved support contact | MISSING for publication | `docs/PRIVACY_POLICY.md` is a draft and explicitly requests these inputs. `CHROME_WEB_STORE_CHECKLIST.md` preserves the checklist. |
| Full HTTPS phishing detection quality | PARTIAL | `security/siteRisk.ts` and `extension/src/pageSignals.ts` implement real heuristics. The offline independent URL test confirmed 188 alerts across 100,945 phishing URLs and zero across 49,196 HTTPS phishing rows. The URL-only result cannot stand in for page checks or a signed feed. |
| Licensed live source, signer and service endpoint | BLOCKED for operation | `THREAT_FEED_SOURCES.md` records licensing uncertainty. `extension/src/siteDatabase.ts:55` starts empty. The empty default conceals no populated, operational feed. |
| AI Gateway and Agent Access | Intentional future placeholders | `extension/src/App.tsx:94`, `:100`, `:492`, and `:538` show Planned routes. No implemented gateway or agent service was found. These routes are outside Phase 1–14. |
| Local inference contracts and prototype | Intentional experiment | `extension/src/inference/contracts.ts:5` is a type boundary. `scripts/site-benchmark.ts:3` evaluates a synthetic classifier. The production path uses rule-based scoring. |
| Operational monitoring coverage | PARTIAL | `extension/src/Diagnostics.tsx:31` checks the real worker with an intentionally synthetic input. Health/status handlers exist. No hosted time series or incident recovery rehearsal was established. |
| Static release wording and compatibility instructions | PARTIAL | `extension/src/BrowserProtection.tsx:340` embeds a historical offline fixture date. It does not claim live provider detection success. `docs/BROWSER_COMPATIBILITY.md:3` and `docs/browsers/OPERA.md:5` still point to 0.13.0. |
| Formatting command | BROKEN validation | `package.json` exposes `format:check`. An isolated run exited nonzero and identified 57 files. Application behavior is separately tested. |
| Legacy Firefox automation | BROKEN validation path | `tests/firefox_smoke.py:100` failed navigation using the installed GeckoDriver and Firefox 162. The supported `tests/firefox-smoke.mjs` path passed on the same candidate. |
| Rebuild provenance | PARTIAL | Retained and freshly built archives both pass integrity checks. All five have different packaged contents. The Chrome comparison showed a Tailwind stylesheet difference and a substantive embedded policy difference. `extension/src/styles.css:1` imports Tailwind. `extension/src/App.tsx:28` imports the policy as text. The retained Chrome dashboard bundle lacks the current Limited Use paragraph. A clean source-bound build and disclosure review are needed for promotion. |
| Real-site consent and account integrations | BLOCKED or UNVERIFIED by scenario | `PHASE_5_TEST_REPORT.md:54` documents older live Gemini guest evidence and blocked access for other providers. Fresh browser tests route controlled composer fixtures. Native notifications, consent/revocation, real clipboard and screen-reader evidence are still needed. |

## Fixture and mock search

The scoped scan covered `extension/src`, `security`, `backend`, `tests`, `scripts` and `.github`. No production TODO/FIXME markers or provider response mocks surfaced in the reviewed patterns. No artificial overview counters were identified. `extension/src/Overview.tsx` and `extension/src/useAuditHistory.ts` derive the displayed activity from local reads. `backend/main.py:109` intentionally responds with process health and fixed service metadata. These public responses advertise service configuration, not a phishing verdict.

`tests/fixtures/browser-composers.ts:43` and `:54` supply test-only synthetic pages. `tests/e2e/extension.spec.ts:33` stubs the clipboard. `tests/siteRisk.test.ts:133` and `tests/phase8.test.ts:174` mock service responses for bounded error-path testing. The runtime does not import these fixtures. UI input placeholders and redaction replacements are intentional. No test skips were found using the scoped `test.skip`, `it.skip`, `describe.skip` and `.todo` patterns. Unsupported environments and unexecuted scenarios are recorded in the [test report](TEST_EXECUTION_REPORT.md).

Manual test targets, rollout requirements and work are tracked in the [roadmap](REMAINING_TASKS_ROADMAP.md).
