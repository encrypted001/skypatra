# Phase 10 browser regression results

Skypatra.ai 0.10.0 on Windows, 27 December 2026. The final runs used fresh headless profiles and rebuilt packages. All 12 Playwright tests passed with zero failures or skips. Firefox passed a separate WebDriver BiDi smoke test.

| Browser | Offline inspection | Composer fixtures | Dashboard ready | Popup ready | Median Send to review |
| --- | --- | --- | ---: | ---: | ---: |
| Playwright Chromium | Passed | Passed | 823 ms | 293 ms | 276 ms |
| Chrome | Passed | Passed | 888 ms | 325 ms | 251 ms |
| Edge | Passed | Passed | 838 ms | 409 ms | 246 ms |
| Brave | Passed | Passed | 1,014 ms | 316 ms | 249 ms |
| Firefox 162.0.2 | Passed | Open | 1,042 ms | Unmeasured | Unmeasured |
| Opera | Package verified | Open | Unmeasured | Unmeasured | Unmeasured |

The four Chromium-based runs each exercised nine built-in adapters and one custom site using synthetic pages. Tests covered Send, supported keyboard shortcuts, redaction, cancellation, repeated submissions, navigation, permission revocation, and unsupported layouts. The initial runs failed when two cancellations of an unchanged draft produced two audit records. The final runs verified one record and zero submissions for that draft.

The offline checks covered inspection, audit consent, settings transfer, worker restart, and narrow layouts. Firefox verified temporary installation, default site permissions, preferences, settings transfer, dashboard and popup navigation, and worker redaction. Its first worker scan took 101 ms. Opera lacked a runnable local installation.

Readiness measures navigation to the visible control in a single cold-load sample. The Send median covers nine synthetic prompts and includes browser interaction and accessibility polling. The branded runs overlapped with an offline stress test. The Chromium dashboard and popup shared a renderer reporting 8,636,064 bytes of JavaScript heap. These samples cannot establish total extension memory or background CPU usage.

## Reproduction

Run `npm run build:all` and set `SKYPATRA_TEST_BUILD` to the matching directory under `dist-browsers`. Use `dist-browsers/chrome` for Playwright Chromium. For branded browsers set `AEGRIX_TEST_CHROMIUM` to the executable path and set `SKYPATRA_TEST_CDP_INSTALL=1` for Chrome. Run `npm run test:e2e`. For Firefox set `SKYPATRA_TEST_FIREFOX` to the executable and run `node tests/firefox-smoke.mjs`.

The harness grants fixture origins in a disposable profile. For manual checks, follow the [installation guide](BUILD_GUIDE.md), enable a supported site, reload it, and use a fictional credential to check review and cancellation. Revoke the site grant and confirm the dashboard shows protection disabled. See the [provider matrix](AI_PLATFORM_COMPATIBILITY.md) for live evidence and [known issues](KNOWN_ISSUES.md) for open checks.
