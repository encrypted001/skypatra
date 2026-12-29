# Beta readiness

## Current decision · 29 December 2026

**NO-GO for private beta and public release.** Live URLhaus hostname parsing passed in the private operator. It parsed 565 records and downloaded 16,771 bytes in 1.85 seconds. All 32 Python tests passed. Public feed distribution remains disabled pending provider redistribution rights and review of proposed entries. Detection acceptance, native browser consent and signed-in provider checks remain open. [Production readiness](../PRODUCTION_READINESS_REPORT.md) · [Test evidence](../INTEGRATION_TEST_RESULTS.md)

## Earlier controlled desktop assessment

**CONDITIONAL GO for a controlled, unpacked desktop beta.** Security and privacy controls, offline inspection, automated package checks and core regression tests support testing with the verified browser flows. Live provider and browser-specific release checks still limit the supported scope.

| Factor | Assessment |
| --- | --- |
| Security and privacy | Local-first processing, constrained runtime messages, optional exact site access, signed rule checks, history deletion and reviewed diagnostic export. The configured advisory, secret and static scans found no actionable results. |
| Performance | Typical and maximum-length scan targets passed. All four Chromium-based popup samples were under 500 ms. Phase 10 verified a 250-scan offline session and full restart. Total extension memory, background CPU and multi-hour behavior remain open. |
| Accuracy | The 24-case synthetic URL experiment measured 83.33% accuracy. Real-world phishing accuracy remains unverified. Indirect instructions and unlabeled secrets can still escape detection. |
| Browser and provider support | Controlled browser tests cover common composer flows, with open Firefox injection and Opera runtime coverage. Live provider evidence remains limited. |
| Accessibility and stability | Keyboard, focus and narrow-layout checks are included. Native browser UI, assistive technologies, long sessions and minimum versions require follow-up. |
| Backend | Optional metadata and operator list. Locally tested timeout, retry, rate limit and offline paths. Actual Render cold-start measurements remain open. |
| Packages and coverage | Five verified archive structures with SHA-256 checksums. Core function coverage exceeded the gate. Nested-range coverage was lower. Signing and store review remain pending. |

See the [Phase 12 benchmarks](../BENCHMARK_RESULTS.md), [security audit](../SECURITY_AUDIT.md) and [release decision](../PHASE_12_REPORT.md). Additional infrastructure cost was ₹0.
