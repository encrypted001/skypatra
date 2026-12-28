# Security

## Scope

Skypatra.ai 0.12.0 supports manual inspection, on-demand page checks and authorized browser previews on nine provider origins and selected custom HTTPS sites. It detects supported disclosure patterns and potential prompt injection, jailbreak, and unsafe instruction signals. Confidence describes the specificity of rule evidence and has no probability calibration. The UI renders inspected content as text. The extension handles recognized DOM send intents. Provider variants and unsupported submission methods may need manual inspection.

Rules skip selected examples and configuration references. Context may be missing or misleading, and unsupported formats and obfuscated credentials can be missed. Valid-looking test data can be flagged. An unterminated private-key marker marks the remaining text for redaction under default policy. Provider rules inspect formats locally. They establish neither authenticity nor current validity and make no service requests. Findings are deduplicated by overlapping region. The report displays up to 250 data findings and 250 instruction findings. All accepted matches contribute to risk and handling.

## Permissions and trust boundaries

- **storage** persists local consent and category settings. The service worker restricts Chrome local storage to trusted extension contexts when Chrome exposes that control. On Chrome 120 the storage area contains preferences only, and the bundled content script still reads configuration through the permission-checked broker.
- The toolbar action opens a packaged popup with a link to the dashboard. The browser preview uses `scripting` and optional exact HTTPS hosts. `activeTab` identifies the current site when the user invokes the toolbar. See [Permissions](PERMISSIONS.md).
- The extension-page content security policy permits bundled scripts and worker assets and limits network connections to HTTPS Render subdomains. Requests require a configured, granted origin and an explicit user action. The UI font ships locally.
- Runtime messages are accepted from the trusted dashboard or popup top frame and checked against strict schemas. Manual text goes directly to the dedicated worker. Browser text is accepted by the local service worker only from an authorized top-frame content script and validated against the existing input limit. The effective input limit is configurable up to 32,768 UTF-16 code units. The UI terminates the worker after eight seconds. Malformed-input tests exercise bounded patterns, grid-like repetitions, and long malformed candidates.
- The extension sends no inspection text or summaries to the backend. Opt-in audit writes contain a timestamp, generated ID, count, overall risk, measured duration, and one representative packaged rule, category, severity, and action. Entries are available to anyone with sufficient access to the browser profile.
- Rule exclusions and severity overrides reduce protection when configured to do so. Exact-value allowances are derived from user-reviewed positions in volatile input. Allowances can let reviewed values remain in copied output.
- Copying output is explicit and uses the system clipboard. WARN keeps a value in the preview and disables the extension's copy button. Review-required, partial, and retained output need confirmation per scan. No browser tab or extension route submits sanitized text. Prompt findings preserve instruction wording. Warned or review-required instructions require per-scan confirmation before copying. Redacted output can still contain sensitive information and unsafe instructions outside the rules' coverage.

The extension uses bundled code and requires explicit action for each optional provider origin. The publisher should review disclosure and Limited Use requirements before a store submission. [Chrome Web Store program policies](https://developer.chrome.com/docs/webstore/program-policies/policies)

Heuristics can miss prompt injection or flag benign text. Provider applications and future agent integrations must enforce trust boundaries, authorization, least privilege, and approval for consequential actions in the application. [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)

Browser review uses a closed shadow root, a native modal dialog, static text nodes, and trusted UI actions. Composer replacement uses text setters. The user must submit from the provider after a review. The extension does not synthesize clicks, key events, or form submissions. DOM event cancellation verifies the original event at the capture point. It cannot establish that a provider never processed the action through another listener or path. The compatibility matrix distinguishes fixture evidence from actual-site verification.

## Report a security issue

Report findings privately to the project maintainer. Use synthetic examples and include the release version, rule ID if available, and the smallest reproduction. A public contact address should be established before store submission.

Optional metadata requests use HTTPS, omit credentials and referrers, reject redirects and validate the response before saving status.
