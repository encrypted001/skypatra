# Performance benchmarks

The baseline was measured on the Phase 9 engine, before Phase 10 edits. Both Node runs used Windows, Node 24.11.0, an Intel i5-12450H and 16 GiB RAM. After 50 warmups, each scenario recorded 250 full local inspections. Limits and fixture contents were the same. Timings include normalization, detection, policy, risk and redaction.

| Scenario | UTF-16 units | Before median | After median | Before p95 | After p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Typical | 75 | 0.542 ms | 0.438 ms | 1.026 ms | 0.914 ms |
| Mixed corpus | 4,552 | 9.644 ms | 10.044 ms | 15.824 ms | 13.600 ms |
| Medium | 8,192 | 16.328 ms | 10.869 ms | 23.346 ms | 15.836 ms |
| Maximum length | 32,768 | 59.513 ms | 39.850 ms | 144.575 ms | 120.231 ms |
| Dense matches | 32,768 | 28.348 ms | 18.005 ms | 49.049 ms | 29.533 ms |
| Malformed input | 32,768 | 6.366 ms | 2.668 ms | 8.472 ms | 5.131 ms |

The typical p95 was below 50 ms and all tested maximum-size scenarios were below 200 ms. Dense-case sampled Node process RSS was 257.07 MiB before and 253.18 MiB after. That includes Node, the loader and fixtures. Total extension memory overhead against the 50 MB target remains unmeasured.

Browser readiness is measured in an offline disposable Chromium profile, from navigation start to the rendered site-protection region or the popup inspection button. The dashboard entry chunk went from about 45.9 kB to 28.1 kB. Full ZIP size went from 306,892 to 314,109 bytes for the Chromium-based targets, including the separately loaded features and new diagnostics.

The browser harness records startup, rendering readiness and renderer heap samples. Popup and dashboard pages can share a renderer, so the heap measurements cannot be added. No background process CPU or user-perceived typing-delay telemetry was collected. Provider tests cover large inputs, repeat actions and navigation with the extension enabled.

The offline Chromium stress run completed 250 dashboard inspections in 373 seconds, including 25 inputs with 32,000 padding characters. Each inspection checked the exact redacted output. The run switched between Settings and Live Inspection every 25 scans, recorded zero page errors, and verified audit consent after a full browser restart.

After forced garbage collection, the dashboard renderer's first and last samples were 4.74 MB and 5.64 MB. The last five samples ranged from 5.56 to 5.64 MB. This short run measures JavaScript heap only. Longer sessions and total process memory remain open.

Run `npm run benchmark` for the engine and `npm run test:e2e -- performance.spec.ts` for UI readiness. See the [browser report](BROWSER_REGRESSION_REPORT.md) for the final cold-load samples.
