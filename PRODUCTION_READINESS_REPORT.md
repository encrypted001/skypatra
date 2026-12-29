# Skypatra.ai 0.14.0 production readiness

## URLhaus private verification · 29 December 2026

**Live URLhaus hostname parsing: PASS.** The authenticated operator check parsed 565 records and downloaded 16,771 bytes in 1.85 seconds. The byte count matched Content-Length and all 32 Python tests passed.

**NO-GO for private beta and public release.** Integration readiness is **88.64% (39 of 44 checks)**. Public feed distribution remains disabled pending provider redistribution rights and review of any entries proposed for publication. Detection acceptance, native browser consent and signed-in provider checks remain open. [Test evidence](INTEGRATION_TEST_RESULTS.md) · [Integration tracker](INTEGRATION_TRACKER.md)

## HTTPS detection and feed follow-up · 28 December 2026

**NO-GO for private beta.** The HTTPS warning policy recalled 0.053% and 0.073% on the two frozen URL datasets. The offline lexical candidate reached 10.85% and 11.21% on the deduplicated independent HTTPS holdouts. The proposed recall requirement is 80%. Native browser consent, signed-in provider checks and an approved hosted reputation feed remain open.

Integration readiness is **86.36% (38 of 44 checks)**. GitHub branch protection and Dependabot controls are verified. The existing Render Free service is healthy and signed delivery passed a loopback round trip. [Detection and integration evidence](INTEGRATION_TEST_RESULTS.md) · [Remaining checklist](MANUAL_ACTIONS_REQUIRED.md)

## Current decision · 28 December 2026

**NO-GO for private beta and extension publication.** The dedicated metadata service is live, and the extension successfully checked its ruleset and service status from a disposable test profile. The HTTPS warning policy detected 1 of 5,705 labeled phishing URLs in PhishDataset and 0 of 49,196 in PhiUSIIL. The trained local review cue reached 0.438% and 0.185% recall on those sets. The proposed recall gate is 80%.

Signed live reputation, signed-in provider layouts, native browser consent prompts, and beta ownership and rollback sign-off remain open. Controlled fixture testing can continue. See the [current evidence](INTEGRATION_TEST_RESULTS.md) and [remaining checklist](MANUAL_ACTIONS_REQUIRED.md).

The hosted security workflow passed and the five local 0.14.0 ZIPs matched its recorded hashes on commit `80585fe`. These packages are ready for controlled verification. [Hosted workflow](https://github.com/encrypted001/skypatra/actions/runs/52263497510)

## Historical readiness decisions

**NO-GO for public and hosted release.** The optional backend can be built and smoke-tested locally. A live production origin, owner-approved threat data and native release evidence are still needed. The [Phase 14 report](PHASE_14_REPORT.md) records the private beta decision and test results.

**NO-GO for Phase 15 beta.** Controlled offline engineering checks with synthetic data may continue. A cohort, signed release provenance, owner approval, hosted verification and independent detection evidence remain open. [Beta test plan](BETA_TEST_PLAN.md)

## Final validation on 28 December 2026

**Private beta remains NO-GO.** Independent HTTPS recall was 0.018% and 0% for the warning policy. The local model improved those figures to 0.438% and 0.185%, below the proposed 80% gate. The UCI HTTPS model precision was 89.22%, below the proposed 95% gate. The [validation record](INTEGRATION_TEST_RESULTS.md) includes both confusion matrices.

The latest [Chrome ZIP](releases/final-validation-0.14.0/skypatra-0.14.0-chrome.zip), [checksums](releases/final-validation-0.14.0/SHA256SUMS-0.14.0.txt) and [artifact manifest](releases/final-validation-0.14.0/ARTIFACT_MANIFEST.json) describe a local candidate. A verified Git commit, hosted run and approved public package remain unavailable. Only a dedicated SkyPatra service may be considered for deployment. AI Sentinel is excluded.

## Earlier integration follow-up on 28 December 2026

The [integration queue](INTEGRATION_TRACKER.md) records the current evidence. The [test results](INTEGRATION_TEST_RESULTS.md) cover production builds, browser behavior and the loopback API. The [external checklist](MANUAL_ACTIONS_REQUIRED.md) consolidates the remaining approvals. No service was created or changed. Additional spend was ₹0.

The new candidate includes a manual lookalike review cue, signed reputation updates, cold-start recovery and nonblocking downloads. Local protections operate during service failure. The live feed remains empty. No current Git revision can be attributed to this folder. The new unsigned [Chrome candidate](releases/integration-0.14.0/skypatra-0.14.0-chrome.zip) and [SHA-256 manifest](releases/integration-0.14.0/SHA256SUMS-0.14.0.txt) are for local verification.

The historical phase ledger records 100% for phases 2, 4, 6, 7, 11 and 12. It records partial completion for phases 1, 3, 5, 8, 9, 10, 13 and 14. Its weighted 82.81% uses a different denominator from the integration queue. The new work advances phases 7 and 11–14 through tested recovery, website reputation, model evaluation and packaging. [Phase ledger](audit/PHASE_WISE_IMPLEMENTATION_AUDIT.md)

| Phase | Prior audit | Current evidence or open gate |
| --- | ---: | --- |
| 1 | 94.12% | MV3 installation and offline inspection verified. Native toolbar acceptance open. |
| 2 | 100% | Local data classification regression suite passed. |
| 3 | 84.62% | Secret handling and redaction passed. Native clipboard verification open. |
| 4 | 100% | Local prompt threat checks passed. |
| 5 | 76.92% | Controlled composers passed. Authorized provider accounts needed. |
| 6 | 100% | Existing branding and dashboard retained. |
| 7 | 100% | Local policy, recovery and metadata verified. |
| 8 | 76.47% | File and privacy paths retained. Live provider checks open. |
| 9 | 84.72% | Five archives verified. Opera runtime open. |
| 10 | 91.67% | Coverage and timing measured. Owner performance budgets open. |
| 11 | 100% | Page inspection and failure recovery verified. |
| 12 | 100% | Local reputation, blocking, exceptions and review cue tested. |
| 13 | 53.41% | Signed snapshot delivery tested locally. Live feeds and independent detection acceptance open. |
| 14 | 53.85% | Production candidates and workflow checks prepared. Hosted deployment, provenance and cohort gates open. |

## Remaining release gates

| Severity | Open issue                                                                                                                                                                                                   | Affected release scope and closure                                                                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Critical | No confirmed critical issue in the configured source, package and local test review.                                                                                                                         | Reopen if new evidence shows a critical issue.                                                                                                                                               |
| High     | Threat database starts empty and no licensed, independently validated live provider is approved. The Phase 13 default URL-only warning recalled 0.19% of labeled phishing rows and zero in its HTTPS subset. | Public threat-feed operation and broad phishing claims. Verify provenance, rights, freshness and hostname false positives, then repeat evaluation. Controlled synthetic tests remain useful. |
| High     | Production Render edge, cold start, active signed delivery and provider behavior are unverified.                                                                                                             | Hosted beta and public release. Obtain authorization for an intended origin and verify the deployment, exact consent, synchronization and degraded operation.                                |
| High     | Native browser permissions, notifications, toolbar, system clipboard and live provider paths still lack current release evidence.                                                                            | Public release. Complete the desktop manual matrix before enabling the corresponding public claims.                                                                                          |
| Medium   | Render Free can sleep and has shared workspace quotas. The direct-peer metadata limiter may group clients behind a proxy. Browser and edge load tests have different scopes.                                 | Hosted use. Establish a measured rate envelope and preserve offline fallback.                                                                                                                |
| Medium   | Store disclosures and support policy require owner approval and public URLs. Keyboard and screen-reader review on released binaries is incomplete.                                                           | Store submission. Approve listing and documentation, then collect native accessibility evidence.                                                                                             |
| Medium   | The supplied folder has no Git metadata, so branch-protected CI promotion, tag verification and history scanning have no local evidence.                                                                     | Artifact promotion. Run CI in the connected repository and preserve the verified build and history scan result.                                                                              |
| Low      | Opera native coverage is outside the primary desktop matrix. Chrome minimum-version recheck is pending.                                                                                                      | Compatibility disclosure. Record exact tested versions and unsupported cases.                                                                                                                |

The maximum-length inspection timing remains a medium performance concern. The isolated Phase 14 p95 was 80.26 ms against 35.46 ms in Phase 11. Capture a like-for-like profile before setting a stable-release latency claim. [Performance](LOAD_TEST_REPORT.md)

Standalone operation depends on browser support and local storage. It keeps its existing offline scan, redaction, UI and bounded threat data paths. [Architecture](INFRASTRUCTURE_ARCHITECTURE.md) · [Security audit](SECURITY_AUDIT.md) · [Release gates](RELEASE_CHECKLIST.md)
