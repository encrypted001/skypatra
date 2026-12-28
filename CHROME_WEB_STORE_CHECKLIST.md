# Chrome Web Store checklist and draft listing

## Listing draft

**Title**  
SkyPatra AI - AI Security & Data Protection Platform

**Short description**  
Inspect AI prompts and page security indicators locally, with optional protection for selected AI websites.

**Detailed description**  
SkyPatra AI helps you review security-sensitive information before you share it in your browser. Inspect text in the dashboard or popup to identify potentially sensitive values, review masked findings and preview redaction. Enable editor protection for selected AI websites and grant access only to the sites you choose.

Check the current page for local indicators and review the reasons for any warning. You can import a reviewed domain list and optionally block exact listed hosts. The threat database starts empty. Local checks work offline, can miss phishing and can flag legitimate activity. A quiet result gives no assurance that a site is safe. The extension requires no account.

**Support draft**  
Use the [installation guide](docs/BUILD_GUIDE.md) and [README](README.md) for setup. For an issue, provide the browser and extension versions, the affected feature and steps using synthetic input. Share only the user-reviewed diagnostics export. The maintainer must supply a public support contact before listing.

## Review and submission gates

- [x] Single-purpose draft describes browser-local security checks and scoped protection before sharing or interacting with suspicious pages. Gateway and agent placeholders provide no deployed services.
- [x] The Chrome ZIP uses MV3, bundled workers/scripts, local fonts and images, and extension-page CSP. Optional remote rules and hostname lists are validated data.
- [x] Permission explanations cover required APIs and separately granted host scopes. [Permission justification](PERMISSIONS.md)
- [x] Privacy and data usage drafts cover local text, page indicators, audit, origin permissions, and optional metadata requests. [Privacy policy](docs/PRIVACY_POLICY.md)
- [ ] Publish an approved support URL and privacy policy on a maintainer-controlled site. Confirm final listing language, consent disclosures and category selections against the exact package.
- [ ] Complete the native permission, navigation, clipboard and accessibility checks on the release matrix. Confirm Store reviewer instructions, screenshots, required promotional images and developer account eligibility before requesting submission approval.
- [ ] Review any broader detection claim against the approved holdout and feed criteria. [Detection acceptance](THREAT_FEED_SOURCES.md#detection-acceptance-before-broader-claims)

## Data usage draft

The extension processes user-selected text, optional editor drafts, selected local file contents and bounded page indicators to perform its stated browser security checks. Processing is local. Optional audit stores only structured summaries. Optional service checks transmit fixed metadata requests to the user-selected HTTPS origin and expose ordinary connection data to the service operator. Drafts, browsing addresses and local findings are excluded from those requests. No ads, data sale, third-party tracking or cross-site user profiles. The maintainer should review the Chrome Web Store disclosure selections against these data flows and approve the Limited Use statement before publication.

The local Store screenshots are 1280 × 800 RGB PNG captures from the packaged extension. The inspection example uses synthetic data. [Security Overview](releases/store-screenshots/01-overview.png) · [Live Inspection](releases/store-screenshots/02-local-inspection.png)

Review these assets and the draft before preparing any optional Store promotional tile. [Store policies](https://developer.chrome.com/docs/webstore/program-policies/policies) · [Image requirements](https://developer.chrome.com/docs/webstore/images)
