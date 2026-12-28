# Phase 11 performance report

Windows, 27 December 2026. The local engine benchmark used Node 24.11.0, 50 warmups and 250 timed inspections per scenario. The full inspection includes detection, risk evaluation and redaction. CPU time is per scan. RSS includes the entire benchmark process.

| Scenario | Median ms | p95 ms | CPU ms | Peak RSS MiB |
| --- | ---: | ---: | ---: | ---: |
| Everyday, 75 UTF-16 units | 0.446 | 1.646 | 0.752 | 110.87 |
| Mixed fixtures | 5.860 | 9.536 | 6.436 | 111.59 |
| Medium, 8,192 units | 9.776 | 13.037 | 10.000 | 129.91 |
| Maximum, 32,768 units | 28.740 | 35.463 | 28.940 | 176.64 |
| Dense matches, 32,768 units | 18.484 | 25.371 | 19.244 | 253.41 |
| Malformed stress | 3.767 | 6.369 | 4.124 | 254.18 |

The Phase 10 everyday and maximum-length p95 samples were 0.914 and 120.231 ms. These separate runs had different machine load. The measurements do not establish a causal speedup.

## Browser measurements

Each row describes one fresh offline profile. Readiness runs from extension document navigation to a visible control. Startup includes launching the browser and waiting for the worker. Send to review measures the median across nine synthetic composers and includes accessibility polling.

| Browser | Startup ms | Dashboard ms | Popup ms | Send to review ms | Shared JS heap bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 762 | 457 | 292 | 197 | 8,808,592 |
| Chrome | 517 | 962 | 168 | 203 | 8,340,932 |
| Edge | 770 | 500 | 242 | 190 | 8,533,008 |
| Brave | 721 | 1,729 | 190 | 216 | 8,343,408 |

All four popup samples met the 500 ms target. Brave had the slowest dashboard sample. Firefox used separate BiDi timing boundaries and reported 5,137 ms to startup, 440 ms to dashboard readiness and 46 ms for its first worker inspection.

## Page checks and idle work

In a separate offline Chromium run, the page renderer accumulated 6 ms of main-thread task time over 15 idle seconds on an ungranted fixture. The sample excludes other processes and cannot establish system-wide CPU usage.

The direct page function ran on a synthetic document containing 3,100 links. After ten warmups, 100 Playwright evaluations measured 2.44 ms median and 3.58 ms p95, including evaluation overhead. Each result indicated partial coverage because the scanner stops at 3,000 nodes. The separate popup test kept its extension document in a background tab and measured 471–2,050 ms from click to observed result across 40 repeated checks. Background scheduling and Playwright polling affect this measurement. Native toolbar interaction remains unmeasured.

The popup now shares one audit read between its summary and provider statistics. The worker skips expiry scans when time-based retention is disabled. Page inspection runs only on request, with no continuous DOM observer. Existing monitor and paste timers debounce work. Concurrent backend checks share a request, and a validated response can be reused for five seconds after permission verification.

Run `npm run benchmark`, `npm run benchmark:quality` and `npm run test:e2e -- performance.spec.ts page-check.spec.ts` for the standard measurements. Long-session CPU, total browser memory and real browsing latency need separate profiling.
