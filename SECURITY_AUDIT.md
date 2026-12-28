# Skypatra.ai security audit

## Phase 14 defensive review

The review covered repository source, locked dependencies, the packaged Chromium and Firefox builds, and controlled local protocol and browser tests. The optional API serves public metadata and bounded prebuilt JSON only. Authentication is unnecessary for those read-only responses. Administrative actions stay in the approved hosting and source-control accounts. CORS accepts only configured exact extension origins and provides a browser access control, while public originless requests remain available. The extension accepts a single HTTPS Render origin, uses fixed paths and rejects redirects. The backend has no outbound fetch path.

The production command disables forwarded identity and access logs, uses one process and caps concurrency. Request size caps, declared-body and query rejection, scoped origin validation and deadlines apply before the metadata handler. The rate budget is process-local and uses the direct socket peer. A shared Render proxy can group requests into one budget. Local tests confirmed that saturated metadata returns 429 while readiness remains available. Hosted proxy behavior and TLS still require verification on an approved service.

The browser package uses a local MV3 worker and restrictive CSP. UI output renders through React and the adapters use DOM text setters. Extension messages require typed payloads and applicable sender, frame, origin, document and permission checks. Optional host access is requested individually. The custom HTTPS feature needs the HTTPS pattern declaration to enable arbitrary user-selected origins. The application makes no use of remote executable code. A signed feed is bounded, time-limited structured data and remains subject to local operator-key verification and explicit enablement.

Local npm and pinned Python advisory checks and Gitleaks found zero known vulnerabilities or unreviewed secret findings within their respective inputs. See the [Phase 14 report](PHASE_14_REPORT.md) for the static scan outcome and [production readiness](PRODUCTION_READINESS_REPORT.md) for remaining issues. A directory scan covers available files. Git history is unavailable in this workspace.

Privacy, request/response and data boundaries are documented in the [infrastructure architecture](INFRASTRUCTURE_ARCHITECTURE.md), [permissions](PERMISSIONS.md) and [privacy policy draft](docs/PRIVACY_POLICY.md). One-time checks see only bounded indicators. Local browsing contexts can present deliberately misleading content, and a quiet result does not establish safety.

## Phase 12 review

The new website path accepts only structured, versioned hostname lists. The browser rejects unsupported fields, expired or replayed data, conflicting categories and oversized responses. The backend serves a fixed operator file without outbound requests. External feed credentials and remote executable code are absent. Local history stores evidence identifiers and scores. The dashboard displays untrusted strings through JSX.

Optional declarativeNetRequest permission is requested through the blocking switch. Dynamic rules are restricted to exact HTTP and HTTPS hosts and main-frame requests. Exceptions and temporary pauses remove affected rules. The browser test used a disposable manifest with a pre-granted permission. Native consent and revocation still require manual verification. The default extension has no active blocklist.

Residual risks include unsigned operator data, delayed expiry after browser suspension, partial visibility of navigation URLs, a possible stale browser rule after a crash and false positives from brand resemblance. The browser does not have global tab history access. The extension does not upload URLs or field values. See the [architecture](THREAT_INTELLIGENCE_ARCHITECTURE.md) and [source evaluation](THREAT_FEED_SOURCES.md).

Phase 12 npm and pinned Python audits reported zero known vulnerabilities. Gitleaks found zero unreviewed findings. Semgrep ran three local rules over 68 files and found zero matches. These results cover the configured checks, with independent testing and publication review outstanding.

## Phase 11 findings retained for context

## Scope and findings

This review covered the Windows local source tree, the five unsigned packages and controlled browser and API fixtures. No critical or high-severity issue was identified within that scope. The checks cover specific implementation paths and three static rules. They leave live site behavior and independent penetration testing open.

| Finding | Change and verification |
| --- | --- |
| Passwords disclosed in prose could bypass assignment matching. | PWD-001 now recognizes explicit disclosures followed by a mixed-character password candidate. The regression verifies redaction and three examples of ordinary guidance. Unlabeled values can still escape detection. |
| Invalid configured origins were silently dropped. | The backend now rejects malformed, wildcard and mixed invalid origin lists at startup. Valid entries are deduplicated. Requests without an Origin header can access the public metadata. |
| Error paths could miss response security headers. | The outer middleware now adds no-store, nosniff and a restrictive CSP to successful and rejected requests. Pytest covers the denied-origin path. |
| A page could shadow form properties with named controls. | The new checker uses the native attribute getter and checks submitter overrides. The browser fixture includes a password input named action and an HTTP override. |
| Page findings could be stale after navigation. | The popup invalidates results on tab changes, loading and URL changes. The browser test verifies clearing on navigation. Changes within a document require another check. |

## Security boundaries

The one-time page check uses the isolated top frame. It limits traversal to 3,000 nodes and samples up to roughly 8 KiB of text in UTF-16 units. It skips editable areas, field values, script bodies, frames and shadow trees. It returns fixed identifiers and a partial-coverage flag. It never follows links, submits forms or fetches script sources. The popup renders bundled explanations through JSX and rejects unknown identifiers.

An external sign-in provider, international domain, CDN or legitimate redirect can trigger a warning. A malicious page can hide content, change after inspection or use JavaScript navigation. The checker reports suspicious indicators without establishing a site's identity or intent.

Existing composer protection uses separate opt-in origin grants. The worker validates message schemas, sender identity, frame, document and origin before checking current preferences and permission. The adapter uses text setters, a closed shadow dialog and explicit user actions. The website controls its editor and may already have observed the draft. Browser history and password-manager access are outside the permission set.

The extension stores preferences locally and limits opt-in audit records to structured summaries. It keeps no page-check history. Users can delete audit entries, reset settings and revoke permissions. Diagnostics exports a user-requested local status report. The optional service receives metadata requests without credentials, referrers or prompt content. It rejects redirects on the client and validates bounded JSON. The service applies a per-process rate limit and keeps short-lived peer digests. Render infrastructure may retain separate logs.

## Chrome Web Store review

The manifest declares MV3, a bundled module worker and a restrictive extension-page CSP. Scripts, styles, fonts and inspection workers ship locally. Remote rules are bounded, validated data. The production archive checks compare manifest permissions and CSP against source, enforce file types and verify ZIP integrity. npm and pip audits found zero known vulnerabilities. Gitleaks reported zero unreviewed findings. Semgrep found zero matches across 64 files under three local rules.

The disclosed purpose is local protection against sensitive information exposure and deceptive page indicators. The existing permissions cover local settings, isolated scripts, temporary active-tab access and audit expiry. The broad optional HTTPS pattern supports exact user-selected site grants. Store review should verify the need for this pattern and the relationship between general page checks and AI prompt protection. [Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [Chrome Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/policies)

**Publication blockers** include a hosted privacy policy, a public support contact, the applicable Limited Use disclosure, completed store data declarations, native permission verification and store review. The [draft privacy policy](docs/PRIVACY_POLICY.md) and [permissions guide](PERMISSIONS.md) describe the product's behavior. No public deployment or submission occurred.
