# SkyPatra AI 0.6.0 verification

The unpacked extension is in dist. Reload it from the same directory in Chrome to preserve the existing profile. The dashboard uses local history, which starts disabled. Website inspection and metadata checks require explicit user action.

## Results

| Check | Result |
| --- | --- |
| Production build, TypeScript and ESLint | Passed |
| Vitest with thread workers | 158 passed across six files |
| FastAPI regression | 5 passed |
| Chromium provider fixtures | Passed for five providers, including permission revocation |
| Chromium dashboard and popup | Passed offline, including audit search, deletion, policy persistence, copying, privacy and narrow navigation |
| npm audit and pinned backend pip-audit | No known vulnerabilities reported |

The browser tests ran separately on the same production build. The sandbox blocked process forks, so Vitest used threads and Playwright ran with permission to launch Chromium. The test harness grants provider origins in a temporary fixture manifest. The production manifest uses optional access.

## Measurements

The unpacked build occupies 788,727 bytes. The dashboard entry is 32.66 kB, the popup entry 3.42 kB and the shared inspection worker 146.82 kB before compression.

One Chromium run recorded navigation durations of 136.3 ms for the dashboard and 164.5 ms for the popup. These measure page loading through the load event. The browser reported 12,691,173 bytes of used JavaScript heap at both later samples. These readings do not isolate individual views.

Five fixture sends reached the review dialog in 133.3?346.1 ms, with a median of 147.4 ms. Eleven recorded engine durations ranged from 1 to 74 ms with a median of 1 ms. The chat renderer heap rose from 5,154,208 to 7,708,284 bytes during the scenario. These are single-run observations.

## Remaining verification and Phase 7 readiness

The local build and regression harness support further development. Phase 5 live-site verification remains open. Verify current signed-in composer layouts, Chrome 120, keyboard and screen-reader navigation, live Render availability and permission denial, and the full range of audit filters and popup setting changes before release. The tests cover selected local fixtures. A canceled send event cannot prove that the provider received nothing. History only counts recorded events and older entries can lack detail.

Phase 7 has not started.
