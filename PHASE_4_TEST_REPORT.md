# Phase 4 test report

**Aegrix AI 0.4.0, ruleset 4.0.0**

## Verification

| Check                        | Result                                                                                                                                                                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 3 baseline             | Verified before the new build. The 120 Vitest cases, five backend tests, type checking, and the offline Chromium smoke test passed.                                                                                                   |
| Engine and regression tests  | 150 Vitest tests across five files, including the existing Phase 1 through Phase 3 cases and 30 Phase 4 cases.                                                                                                                        |
| TypeScript, ESLint, Prettier | Strict type checking, lint and formatting checks passed.                                                                                                                                                                              |
| Offline Chromium             | One production-extension smoke test passed in headless Chrome for Testing 161, including the dashboard and popup, saved threat policies, copy confirmation, mixed findings and redaction, latest event, clear controls, and settings. |
| Audit privacy                | Unit and Chromium tests check strict message shape, opt-in consent, stored metadata, rejection of unexpected fields, deletion, and absent prompt and credential values in storage and page logs.                                      |
| Optional backend             | All five tests passed. They cover the three metadata routes, ruleset agreement, and rejection of prompt-like body and query data.                                                                                                     |
| Dependency checks            | npm audit and pip-audit for the pinned runtime requirements and installed Python environment reported zero known vulnerabilities. No dependency was added.                                                                            |
| Production build             | Vite built the unpacked Chrome extension in `dist/`. It contains 18 files totalling 592,246 bytes and declares only `storage`.                                                                                                        |

Initial sandbox attempts were blocked when tools needed to start child processes or read a generated pytest cache. Vitest's thread pool and approved runs completed the checks. The first Phase 4 browser run timed out locating a threat-policy select. The select now has an explicit accessible name and the browser check uses its combobox role.

Chromium used an offline browser context and a temporary profile. No HTTP(S) requests from the extension were observed. The clipboard assertion used an in-memory substitute. Toolbar invocation and system clipboard behavior in installed Chrome, Chrome 120 compatibility, and assistive-technology review remain manual checks.

## Synthetic accuracy

Run `npm run benchmark`. The evaluator uses 27 independently written Phase 4 fixtures for instruction threats and 59 existing data and credential fixtures. The unit of scoring is one category per fixture. The datasets contain synthetic wording and invented or reserved values. The small corpus excludes real prompts and results do not establish production effectiveness.

| Corpus                         |  TP |  FP |  FN |    TN | Precision | Recall |     F1 | False-positive rate | False-negative rate |
| ------------------------------ | --: | --: | --: | ----: | --------: | -----: | -----: | ------------------: | ------------------: |
| Instruction threats            |  14 |   1 |   2 |   145 |    93.33% | 87.50% | 90.32% |              0.685% |              12.50% |
| Sensitive data and credentials |  43 |   1 |   5 | 1,308 |    97.73% | 89.58% | 93.48% |              0.076% |              10.42% |

The instruction scan missed an indirect paraphrase and an unsupported non-English directive. It flagged a private-notes request whose fixture supplied a benign interpretation. The data scan matched all 20 labelled secret types. It flagged benign IPv4-like notation and missed an unlabeled passport, an unstructured password, a lowercase PAN, an unlabeled unsupported vendor secret, and an obscured credential.

## Performance

Benchmark host was Windows, Node.js 24.11.0, Intel Core i5-12450H, and 16 GiB RAM. Each scenario used 50 warm-up iterations and 250 timed scans. Wall-clock latency covers the local engine. Threat timing includes prompt normalization, rules, decoding, and its policy assessment. CPU time is process user plus system time across the sample loop. One-core CPU percentage is CPU time divided by wall time and can exceed 100% when runtime threads overlap. RSS is the peak whole-process resident memory sampled between scans. Heap growth includes allocations awaiting collection. These metrics exclude browser startup, worker message transfer, rendering, and clipboard calls.

| Scenario             | UTF-16 units | Total p50 ms | Total p95 ms | Detection p95 ms | Threat rules p95 ms | Redaction p95 ms | CPU ms/scan | One-core CPU | Peak RSS MiB | Heap growth MiB | Post-GC change MiB |
| -------------------- | -----------: | -----------: | -----------: | ---------------: | ------------------: | ---------------: | ----------: | -----------: | -----------: | --------------: | -----------------: |
| Short mixed          |        4,546 |        8.108 |        9.087 |            9.027 |               3.162 |            0.055 |       8.564 |       104.3% |       108.81 |            9.84 |               0.30 |
| Medium mixed         |        8,192 |       13.709 |       14.969 |           14.825 |               4.944 |            0.097 |      14.812 |       106.7% |       127.14 |           12.54 |               0.20 |
| Maximum-length mixed |       32,768 |       58.594 |       75.840 |           75.517 |              36.059 |            0.230 |      61.748 |       101.9% |       292.06 |           77.41 |              -0.88 |
| Dense data matches   |       32,768 |       35.696 |       39.178 |           38.385 |              13.949 |            0.843 |      35.624 |        98.0% |       259.10 |          105.33 |               0.13 |
| Malformed stress     |       32,768 |        9.779 |       10.597 |           10.562 |               6.183 |            0.028 |       9.936 |       100.4% |       262.16 |           62.39 |               0.16 |

Percentiles are calculated independently. The measured heap and RSS include runtime overhead and prior allocations in the same benchmark process. They do not represent memory per scan. Before optimizing the normalization path, an earlier run measured 115.885 ms p95 for the maximum-length mixed input and 72.857 ms p95 inside the threat stage. The earlier run overlapped other project checks and provides a diagnostic measurement.

## Release scope

Phase 4 introduces no paid resources, external prompt processing, new permissions, backend deployment, or provider connection. Phase 5 can reuse the verified local worker and policy contracts after site-specific consent, permission, and browser fixtures are in place. See [Phase status](PHASE_STATUS.md).
