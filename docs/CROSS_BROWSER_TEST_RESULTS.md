# Cross-browser test results

This page records the Phase 9 baseline. See the [Phase 10 regression report](BROWSER_REGRESSION_REPORT.md) for Skypatra.ai 0.10.0.

Windows, 27 December 2026. Chromium fixtures use a fresh unpacked extension profile and local synthetic pages. Firefox runs the unpacked extension in a disposable headless profile through WebDriver BiDi. Live site evidence is listed in the [AI platform compatibility matrix](AI_PLATFORM_COMPATIBILITY.md).

| Check                      | Result and scope                                                                                                                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript and ESLint      | Passed                                                                                                                                                                                                                                |
| Vitest                     | 177 tests passed in nine files                                                                                                                                                                                                        |
| FastAPI pytest             | Nine tests passed                                                                                                                                                                                                                     |
| npm advisory audit         | Zero known vulnerabilities reported                                                                                                                                                                                                   |
| Build and ZIP validation   | Five targets passed manifest, file allowlist and archive integrity checks                                                                                                                                                             |
| Chromium production smoke  | Passed offline inspection, popup, audit privacy, settings export, oversized import handling, confirmation, and imported settings persistence                                                                                          |
| Chromium composer fixtures | Passed for all nine built-in adapters and one authorized custom site. Covered local review and redaction, supported keyboard and Send controls, opt-in paste warnings, security modes, permission revocation, and unsupported layouts |
| Mozilla Firefox 162.0.2    | Passed temporary install, background messaging, empty default site grants, isolated preferences, settings transfer, popup and dashboard load, and offline worker redaction                                                            |

| Branded browser       | Offline production smoke       | Controlled composer fixtures |
| --------------------- | ------------------------------ | ---------------------------- |
| Chrome 159.0.8154.113 | Passed                         | Passed                       |
| Edge 159.0.4402.78    | Passed                         | Passed                       |
| Brave 1.101.68        | Passed                         | Passed                       |
| Firefox 162.0.2       | Passed                         | Open                         |
| Opera                 | No runnable installation found | Open                         |

The Python advisory service could not be reached from this environment. The local Gitleaks rerun was blocked by automatic approval review's usage limit. Both checks are configured in CI. The workspace-wide formatter was blocked by inaccessible Pytest cache directories. The changed extension and browser test sources passed targeted formatting checks.

The composer harness uses fixture-only grants. Native permission prompts, native toolbar panels, full keyboard and screen-reader checks, and minimum browser versions require separate verification. Firefox composer injection and revocation require browser coverage beyond the smoke test.

## Measurements

| Sample                                                       |                Result |
| ------------------------------------------------------------ | --------------------: |
| Chromium dashboard navigation                                |               75.9 ms |
| Chromium popup document navigation                           |               75.3 ms |
| Chromium reported JS heap during the UI smoke                |              13.6 MiB |
| Chromium median Send-to-review latency across nine fixtures  |              315.5 ms |
| Chromium chat renderer heap before and after the fixture run | 5.08 MiB and 5.21 MiB |
| Chrome median Send-to-review latency across nine fixtures    |              213.4 ms |
| Edge median Send-to-review latency across nine fixtures      |              205.4 ms |
| Brave median Send-to-review latency across nine fixtures     |              309.5 ms |
| Firefox process launch to BiDi session                       |                4.46 s |
| Firefox dashboard ready after navigation                     |                451 ms |
| Firefox first worker scan of a synthetic credential          |                 58 ms |
| Chrome, Edge, Brave and Opera ZIP size each                  |         306,892 bytes |
| Firefox ZIP size                                             |         307,111 bytes |

Browser timings are single samples from separate headless runs. Chromium navigation, Firefox process startup, and Firefox UI readiness use different measurement boundaries. Background CPU and comparable per-browser memory profiles remain unmeasured.

The shared Node engine measured 0.171 ms median and 0.466 ms p95 for the 75-character fixture. The maximum-length p95 dropped from 447.653 ms in the first run to 130.836 ms in the repeat, with a 68.179 ms repeat median. Phase 8 measured 96.887 ms p95. The 32,768-character dense fixture sampled a 258.69 MiB process RSS peak in the repeat. Timings varied under concurrent local work. The difference from Phase 8 still merits a controlled comparison. Synthetic category accuracy remained 97.7% precision and 89.6% recall for sensitive data and 93.3% precision and 87.5% recall for instruction-related findings.

## Reproduce locally

Run `npm run build`, install Playwright Chromium, and run `npm run test:e2e`. Set `AEGRIX_TEST_CHROMIUM` to a branded browser executable and `SKYPATRA_TEST_BUILD` to its matching unpacked build. For current branded Chrome set `SKYPATRA_TEST_CDP_INSTALL=1` to install the package through the [DevTools extension command](https://chromedevtools.github.io/devtools-protocol/tot/Extensions/#method-loadUnpacked).

Run `npm run build:firefox` and `node tests/firefox-smoke.mjs` with Firefox on PATH or `SKYPATRA_TEST_FIREFOX` set to its executable. The smoke harness enables Firefox's local automation in a disposable, network-isolated profile. Use the [build guide](BUILD_GUIDE.md) for manual installation.
