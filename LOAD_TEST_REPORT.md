# Phase 14 performance and load test report

Tests used Windows, a 12th Gen Intel Core i5-12450H with 16 GiB RAM, Node 24.11.0 and the pinned Python 3.14.11 release. Backend traffic was loopback only. The browser tests used disposable profiles and controlled fixtures. Earlier phase samples used different load and test conditions, which limit regression comparisons.

## Local backend

The client started a new Uvicorn process with the production worker policy and polled until the first valid health reply. It then issued 56 metadata requests using fresh local HTTP connections.

| Concurrent clients | Requests | HTTP 200 | p50       | p95         | Requests/sec |
| ------------------ | -------- | -------- | --------- | ----------- | ------------ |
| 1                  | 8        | 8        | 44.41 ms  | 85.01 ms    | 19.9         |
| 8                  | 16       | 16       | 300.54 ms | 469.02 ms   | 16.8         |
| 16                 | 32       | 32       | 589.39 ms | 1,301.83 ms | 12.4         |

Process startup to health was **3.44 s**. The next six requests returned 200, 200, 200, 200, 429 and 429. Readiness still returned 200. The client used Python's `urllib` and constructed an opener for each request. Timings include client work and local host scheduling during concurrent browser verification. An earlier 3.14.4 run reached health in 4.21 s and measured 196–736 ms p95 across the same groups. Both runs characterize this local setup. Render's documented spin-up is roughly one minute. TLS, hosted response time and hosted cold start remain unmeasured. [Render Free](https://render.com/docs/free)

## Detection and local threat lookup

The bundled engine benchmark used the existing synthetic scenarios, with 50 warm-ups and 250 samples each. The second run started after the browser matrix and audit jobs finished. Both runs used the same bundled benchmark and inputs.

| Engine scenario  | Isolated p50 | Isolated p95 | Concurrent p95 | Isolated sampled Node peak RSS |
| ---------------- | ------------ | ------------ | -------------- | ------------------------------ |
| Everyday         | 0.26 ms      | 0.49 ms      | 2.55 ms        | 68.42 MiB                      |
| Mixed fixtures   | 7.78 ms      | 11.53 ms     | 24.01 ms       | 72.80 MiB                      |
| Medium           | 13.02 ms     | 16.27 ms     | 29.87 ms       | 76.48 MiB                      |
| Maximum length   | 49.67 ms     | 80.26 ms     | 229.11 ms      | 143.28 MiB                     |
| Dense matches    | 25.63 ms     | 34.28 ms     | 143.81 ms      | 186.92 MiB                     |
| Malformed stress | 6.02 ms      | 7.33 ms      | 22.11 ms       | 191.81 MiB                     |

The 500-entry lookup benchmark rebuilt the active in-memory hostname map and checked one hit per iteration. After 100 warm-ups, 1,000 measurements gave 0.103 ms p50 and 0.279 ms p95. The sample excludes IndexedDB startup and reads. The existing prompt fixture set had 43 true positives, five misses and one false positive by category. A separate offline rerun on the 235,795-row PhiUSIIL corpus reproduced the Phase 13 URL-only accuracy counts. [Detection rerun](PHASE_14_REPORT.md)

Phase 11 recorded 35.46 ms p95 for maximum-length inspection. The Phase 14 isolated sample was 80.26 ms p95, and the concurrent sample reached 229.11 ms p95. The difference warrants profiling with identical builds and host conditions. Phase 12 recorded 5.76 ms p95 for a direct page check. The Phase 14 capped page fixture times include browser and extension messaging, which makes a direct comparison inappropriate. Phase 13 independently measured phishing recall and sampled popup reloads over two minutes. [Phase 11](PHASE_11_REPORT.md) · [Phase 12](PHASE_12_REPORT.md) · [Phase 13](PHASE_13_REPORT.md)

The Chrome, Edge, Brave and Opera production ZIPs each contain 29 files and are 326,832 bytes. Firefox contains 30 files and is 327,027 bytes. [Checksums](releases/SHA256SUMS-0.14.0.txt)

## Offline Chromium idle and reload sample

In a separate Chromium performance test the fresh dashboard became usable in 1,013 ms and the popup in 364 ms, measured from document navigation to Playwright's visible control assertion. Popup reloads at the start and end of a 30-second sample became usable in 396 and 414 ms. Shared renderer heap was 12.35 MB and 10.78 MB at the two reloads. CDP reported 3.30 ms of renderer task time during a 15-second idle sample. This metric includes tasks in the shared extension renderer and does not isolate service-worker CPU or total browser RAM. Phase 12 reported 8.88 ms of renderer task time over 15 seconds and 8.76–9.28 MB of popup heap. Phase 13's longer sample reported 135–488 ms popup reloads and 11.0–14.8 MB of renderer heap.

| Matrix browser   | Browser and worker start | Dashboard readiness | Popup readiness | Shared renderer heap |
| ---------------- | ------------------------ | ------------------- | --------------- | -------------------- |
| Bundled Chromium | 1,841 ms                 | 826 ms              | 373 ms          | 9.03 MB              |
| Google Chrome    | 1,868 ms                 | 1,697 ms            | 423 ms          | 8.49 MB              |
| Microsoft Edge   | 2,408 ms                 | 1,074 ms            | 399 ms          | 8.42 MB              |
| Brave            | 2,000 ms                 | 713 ms              | 311 ms          | 8.89 MB              |

Each row is a single fresh-profile sample from the browser matrix. The popup readiness range of 311–423 ms compares with 168–292 ms in Phase 11 and 165–323 ms in Phase 12. These samples include browser scheduling and control visibility checks. They identify a timing difference on the tested setup without isolating its cause.

## Phase 14 follow-up on 28 December 2026

Playwright Chromium revision 1260 ran the retained Chrome 0.14.0 build offline with one worker and a fresh profile per run. Startup ends when the service worker is available. Dashboard and popup times measure navigation through the first visible target control. Idle time measures shared renderer tasks over 15 seconds. Heap is shared renderer usage after the idle sample.

| Run | Startup (ms) | Dashboard (ms) | Popup (ms) | Idle tasks (ms) | Heap (bytes) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 2,100 | 698 | 323 | 4.768 | 9,495,748 |
| 2 | 2,660 | 893 | 398 | 4.307 | 9,634,392 |
| 3 | 2,761 | 824 | 428 | 4.229 | 9,644,980 |

Median popup readiness was 398 ms. The three samples show variation across fresh starts. Two isolated engine runs measured 47.062–55.993 ms p95 for 32,768 characters, with detection accounting for most of the time. The provisional fixture targets of 100 ms p95 and 200 MiB peak process RSS await owner approval. See the [implementation record](IMPLEMENTATION_PROGRESS.md).
