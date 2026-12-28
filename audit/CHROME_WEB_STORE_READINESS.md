# Chrome Web Store readiness

**NO-GO for submission.** Local ZIPs and visual assets satisfy the repository's mechanical checks. Developer Dashboard setup, approved public privacy/support materials, native consent evidence and release claims remain open. No submission, publish action or developer-account change was made.

| Check | Evidence | Status |
| --- | --- | --- |
| Manifest and icons | MV3, bundled module worker, `action.default_popup`, dashboard and valid 16/32/48/128 px icons. ZIP manifest and references validated in the packager. | Verified locally |
| Archive and screenshots | Chrome ZIP manifest, contents and digest verified. Two 1280×800 RGB screenshots from prior identical-version package, reviewed in the retained deliverables. | Mechanical asset checks passed |
| Purpose and descriptions | Listing draft covers local prompt and website safety. Electronically distinguish optional provider preview, local site indicators, and future Gateway/Agent pages when reviewing the final purpose. | Owner review pending |
| Permissions | Default scopes suit local settings, explicit injection and alarms. Optional broad HTTPS match declaration enables user-selected site grants. Optional blocking and notifications need their own consent flows. | Rationale exists; native proof pending |
| Remote-hosted code | CSP and bundle include local code; remote signed artifacts are parsed as data and interpreted by built-in logic. The scoped source and package checks found no remote script path. | Verified at local scope |
| Data usage and consent | Repository draft covers local text, password and personal data handling, page indicators, site choices, exports and optional metadata requests. The retained Chrome dashboard bundle omits the draft's current Limited Use paragraph, which is present in the audit rebuild. Public policy URL, approved disclosure, final data-use selections and native opt-in/revoke proof remain outstanding. | Publication blocker |
| Accuracy of claims | Default threat database starts empty. URL heuristics miss most phishing in the held-out dataset. Live provider status varies. Marketing needs to reflect bounded indicators and opt-in workflow. | Publication blocker |
| Support, accessibility and eligibility | Local installation and troubleshooting instructions exist. Public support contact, reviewer instructions, developer eligibility, platform keyboard and screen-reader checks and native clipboard confirmation remain open. | Publication blocker |
| Promotion and approval | Controlled ZIP build and manual promotion policy exist. Clean CI provenance, final content/hashes and explicit authorization are required. | Publication blocker |

Google's current policy requires a narrow disclosed purpose, least-privilege permission requests, accurate privacy disclosures and Limited Use. A compliant archive is one input into review. An icon and screenshot are required; the optional promotional tile is outside this audit's blockers. [Chrome Web Store program policies](https://developer.chrome.com/docs/webstore/program-policies/policies) · [Remote-hosted code guidance](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code) · [Image requirements](https://developer.chrome.com/docs/webstore/images) · [Store publishing flow](https://developer.chrome.com/docs/webstore/publish)

See [listing draft](../CHROME_WEB_STORE_CHECKLIST.md), [privacy draft](../docs/PRIVACY_POLICY.md), [permissions](../PERMISSIONS.md) and [candidate checksums](../releases/SHA256SUMS-0.14.0.txt).
