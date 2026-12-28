# Phase 5 test report

**Aegrix AI 0.5.0, packaged ruleset 4.0.0**

## Verification scope

The Phase 4 production build passed the 150-case unit baseline, five backend checks, and the offline Chromium smoke test before browser integration. Phase 5 adds eight cases for origin and route boundaries, top-frame sender validation, strict payloads, and disabled-by-default permission migration.

The browser fixture suite uses a temporary copy of the built extension and seeds its five narrowly scoped host grants in Chrome for Testing. It fulfills every provider navigation with an inert synthetic document and keeps the context offline. The separate production-manifest smoke test verifies zero initial host grants, zero registered scripts, and rejection of an ungranted site enable. The initial suite used pre-grants. A separate follow-up exercised Chrome's native permission prompt with the unmodified production manifest.

## Results

| Check                            | Result                                                                                                                                                                                                                                                                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 1–4 and Phase 5 unit tests | 158 tests passed across six files.                                                                                                                                                                                                                                                                                               |
| TypeScript, ESLint, Prettier     | Release checks passed.                                                                                                                                                                                                                                                                                                           |
| Production extension smoke test  | Offline manual dashboard and popup, redaction and clipboard substitute, preferences migration and persistence, audit privacy, and no initial website grants.                                                                                                                                                                     |
| Provider fixture suite           | All five origins intercepted their fixture send button and advertised Enter. The suite covers modified Enter, multiline drafts, approved redaction, canceled and repeated review, oversized text, dynamic and ambiguous editors, SPA navigation, master disable, per-site disable, Chrome-managed revocation, and multiple tabs. |
| Storage and network              | Verified no raw prompt or credential in extension audit results and no unexpected HTTP(S) requests in the fixtures. The test harness served inert pages while the browser context remained offline.                                                                                                                              |
| Backend regression               | Five tests passed. Health, status, and ruleset responses remain metadata-only.                                                                                                                                                                                                                                                   |
| Dependency advisories            | npm audit, pinned Python runtime audit, and installed Python environment audit reported zero known vulnerabilities.                                                                                                                                                                                                              |
| Load-unpacked package            | Vite built 19 files totalling 758,946 bytes, including the isolated browser script. The packaged ruleset stays at 4.0.0 because Phase 5 changes integration and policy orchestration.                                                                                                                                            |

The five-fixture Chromium run and the separate Phase 4 regression both passed in Chrome for Testing 161. An earlier fixture attempt was stopped by Playwright's immediate assertion on an asynchronously saved checkbox. The test was adjusted to exercise the clicked setting and wait for the persisted UI state.

## Measured browser performance

Each row is one cold-to-warm sample in the same persistent browser profile. The wall sample includes the Playwright click round trip, input actionability, local inspection, dialog rendering, and accessibility-tree polling.

| Synthetic provider page | Tested send button to observed dialog |
| ----------------------- | ------------------------------------: |
| ChatGPT                 |                              405.5 ms |
| Claude                  |                              124.5 ms |
| Gemini                  |                              155.1 ms |
| DeepSeek                |                              155.9 ms |
| Microsoft Copilot       |                              137.4 ms |

The 11 saved browser scan durations had a median of 1 ms and a maximum of 57 ms, rounded to whole milliseconds by the audit record. Chrome reported 5,091,456 bytes of renderer JavaScript heap before the additional ChatGPT stress and navigation sequence and 7,616,028 bytes after it. This unforced-GC sample includes the entire renderer and fixture page. No performance guarantees are inferred from the five fixture pages.

## Measured engine performance

| Scenario             | UTF-16 units | Total p50 / p95 ms | Detection p95 ms | Threat rules p95 ms | Redaction p95 ms | CPU ms/scan | One-core CPU | Peak RSS MiB | Heap growth MiB |
| -------------------- | -----------: | -----------------: | ---------------: | ------------------: | ---------------: | ----------: | -----------: | -----------: | --------------: |
| Short mixed          |        4,546 |     8.511 / 10.524 |           10.307 |               3.619 |            0.073 |       9.064 |       103.7% |       108.67 |            9.93 |
| Medium mixed         |        8,192 |    14.008 / 18.089 |           17.975 |               5.686 |            0.118 |      15.064 |       103.4% |       126.16 |           12.55 |
| Maximum-length mixed |       32,768 |    58.755 / 73.195 |           72.990 |              36.725 |            0.261 |      61.748 |       102.0% |       286.79 |           74.88 |
| Dense data matches   |       32,768 |    35.347 / 37.323 |           36.646 |              13.437 |            0.839 |      35.312 |        99.1% |       259.00 |          105.31 |
| Malformed stress     |       32,768 |     9.976 / 11.181 |           11.133 |               6.686 |            0.030 |      10.312 |       101.4% |       261.10 |           62.39 |

CPU is measured as process user plus system time. One-core CPU can exceed 100% when runtime threads overlap. The 59 data fixtures produced 97.73% precision and 89.58% recall. The 27 instruction fixtures produced 93.33% precision and 87.50% recall. Both results match the Phase 4 benchmark counts.

The Node benchmark uses 50 warm-up scans and 250 observations per scenario on Windows with Node.js 24.11.0, an Intel Core i5-12450H and 16 GiB RAM. Browser IPC, renderer work, and human review are outside those Node measurements. RSS describes the whole Node process, including objects and native allocations unrelated to the current scan. The browser fixture reports inspection-to-alert wall measurements separately. The synthetic evaluation covers known text fixtures. It does not establish protection against real attacks or current provider layout behavior.

## Follow-up verification on December 25, 2026

- **Live Gemini guest composer**. Chrome for Testing 161 reached the actual guest composer. With network access disabled before the Send click, the extension showed a masked credential warning for an inert test value. A deliberate keyboard choice applied redaction, the replacement was observed in the live editor, and the draft was cleared. The check used a clean profile and a temporary Gemini-only host grant. It did not send a prompt.
- **Other live providers**. ChatGPT and Claude presented HTTP 403 challenge pages, and DeepSeek returned HTTP 403 without a composer. Microsoft Copilot redirected to copilot.com and presented sign-in. The extension now requests only copilot.com for Copilot. These results leave the four composer flows pending. [Compatibility matrix](COMPATIBILITY_MATRIX.md)
- **Native Chrome permission prompt**. With the production manifest unchanged in a separate visible Chrome for Testing 161 profile, Windows UI Automation selected Cancel and confirmed no grant, selected Allow and confirmed the exact ChatGPT grant, and verified revocation through Aegrix AI.
- **Minimum Chrome**. Chrome for Testing 120.0.6099.109 exposed a startup failure because it lacks `chrome.storage.local.setAccessLevel`. The background worker now uses the API when present. The rebuilt extension passed the offline production smoke test and the five-provider fixture suite on Chrome 120. The fixture test now waits for Chrome to finish registering all selected adapters before checking their IDs.
- **Accessibility**. The offline browser fixture verified the warning's accessible name and description, the masked evidence, initial focus on Cancel, keyboard actions, and return of focus to the editor. Windows UI Automation separately exposed the alert title, finding, masked evidence, and all three action labels. The Windows desktop focus reading did not match the expected control during that separate probe. Speech output and independent desktop screen-reader behavior remain manual checks.

The follow-up load-unpacked build contains 19 files totaling 759,070 bytes. Both Chromium suites passed on Chrome for Testing 120 and 161. The 158 Vitest cases, TypeScript type checking, and ESLint also passed after the changes.

Phase 5 remains open for authorized live checks on the four unavailable composers. Installed-Chrome clipboard integration and screen-reader speech verification also remain pending. No provider messages were sent and no external service was deployed. See [Phase status](PHASE_STATUS.md).
