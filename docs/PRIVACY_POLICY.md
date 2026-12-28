# Skypatra.ai privacy policy draft

## What the extension handles

Skypatra.ai checks text you select for inspection and, with your permission, drafts in supported AI website editors. This can include personal, financial, authentication or confidential information. You may choose to inspect a local text file. The extension processes its contents in memory and does not upload the file. It does not read the rest of your filesystem, clipboard history or unrelated forms.

When you select **Check current page**, a one-time local check examines the top-level page address, link labels and destinations, form and script attributes, and a bounded sample of page text. It skips editable text, form values and script bodies. Only fixed warning identifiers and a coverage flag return from the injected scanner. The popup uses the active tab address locally to score the page. When a browser exposes a navigation URL under existing permissions, the extension checks it locally for a toolbar warning.

Website intelligence stores imported hostnames, exceptions, the operator's public signing key, source and update times in local IndexedDB. Optional blocking uses browser navigation rules. With audit history enabled, the extension saves up to 50 website findings with timestamps, scores and evidence identifiers. A deliberate false-positive report saves the same fields locally even when history is off. These records exclude URLs, page contents and field values. Clear them through Privacy Center or clear the entire website database through Website intelligence.

Manual and optional daily updates fetch a signed list from the Render origin you configure. They send no browsing addresses or inspection results. The service can see normal connection information. Disabling automatic updates stops scheduled downloads.

Optional browser notifications show generic website warnings, protection status and update failures. They contain no URLs, prompt text or findings. A session-only timestamp limits their frequency. Both notification settings start off.

Automatic website inspection is off by default. You choose individual providers and can revoke access. Optional paste warnings check supported editors after a paste. The website controls its own editor and may receive text before a warning appears. The extension never submits a revised prompt for you.

Universal Protection is off by default. Adding a custom website stores its exact HTTPS origin locally. Enabling it requests access to that origin. Custom website inspections use a generic provider label in history.

## Local records and choices

History is off by default. When enabled, local records include times, provider identifiers, counts, risk scores, rule identifiers, confidence, categories, timing and confirmed actions. They exclude prompt text, detected values, file names and full page URLs. You can delete history, choose a retention period or export a JSON report. Exported files are under your control.

Preferences include your site choices, protection settings, public indicators, imported rules and optional service settings. Use only public information in rule files and indicators. Settings reset removes these preferences and requests revocation of optional grants. History deletion is separate.

An optional settings export can include your configured website origins and public rule data. Import requires your confirmation and cannot grant browser permissions.

## Connectivity and access

The extension requires no account. Inspection works offline. If you configure a Render service and request a check, it receives an HTTPS request for health, service status and ruleset version. A separate signed-rule check requests a public rules file. These requests omit prompts and inspection records. The server and network operators can see normal connection metadata, including IP addresses. The server uses short-lived address digests for rate limiting.

The extension does not sell data, serve ads or use third-party tracking. Local storage is accessible to someone with sufficient access to your browser profile or device. It does not guarantee encryption against device compromise. Clipboard contents and exported reports can be accessible to other applications.

Skypatra.ai uses data only for the browser security and support purposes described in this policy and adheres to the Chrome Web Store User Data Policy, including its Limited Use requirements. [Chrome Web Store policy](https://developer.chrome.com/docs/webstore/program-policies/policies)

## How to exercise your controls

Open Privacy Center to manage access, inspect retention settings, export or erase records, reset settings and disconnect the optional service. Removing the extension removes its local browser data. Delete exported files separately. Contact the project maintainer through your distribution channel for privacy questions. A public contact and hosted policy URL must be supplied before publication.
