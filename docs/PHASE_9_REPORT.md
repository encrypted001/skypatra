# Phase 9 release report

Skypatra.ai 0.9.0 adds separate browser packages, experimental adapters for Perplexity, Grok, Poe and Microsoft 365 Copilot, and opt-in Universal Protection for exact HTTPS sites. Existing local rules, risk scoring and redaction run in the shared engine. The dashboard shows the running browser, extension version, rule version, permission and adapter status, and protection mode.

Universal Protection requires both global website inspection and a separate site grant. The generic adapter recognizes labeled text inputs, textareas, and contenteditable message editors. It requires a unique supported Send control and excludes password and account forms. Approved redactions stay in the composer for review before the user sends.

**Settings → Transfer settings** reads and writes a versioned JSON file. Imports are size-limited, validate the schema, and require confirmation. Imported custom sites need explicit enablement. Existing browser grants are managed through site controls. Settings transfer leaves history, inspected content, and backend trust configuration on the originating device.

## Files and distribution

- Browser runtime and UI in `extension/src/webext.ts`, `extension/src/providers/`, `extension/src/CustomProtection.tsx`, `extension/src/BrowserProtection.tsx`, and `extension/src/SettingsPortability.tsx`. The background broker, preference storage and audit UI handle the new provider and settings operations.
- Build and packaging in `scripts/build-browsers.mjs`, `scripts/package-browsers.py`, the extension manifest, and package commands. The GitHub workflow builds and archives the five targets after automated checks.
- Verification in `tests/e2e/`, `tests/firefox-smoke.mjs`, and the existing unit and backend suites. The backend accepts explicitly configured Chromium and Firefox extension origins.

The [build guide](BUILD_GUIDE.md) lists unpacked loading and store preparation for each browser. ZIP packages are generated in `releases/`. See the [browser compatibility matrix](BROWSER_COMPATIBILITY.md), [AI platform compatibility matrix](AI_PLATFORM_COMPATIBILITY.md), [cross-browser architecture](CROSS_BROWSER_ARCHITECTURE.md), and [test and performance results](CROSS_BROWSER_TEST_RESULTS.md).

## Release readiness

The packages are available for controlled evaluation. Chrome, Edge and Brave passed the offline smoke and composer checks. Firefox passed the offline smoke. Firefox composer coverage, Opera runtime, live signed-in composers, native permission prompts and toolbar behavior, minimum-version and accessibility checks, and a live Render cold-start run remain open. Enterprise Copilot also needs a tenant with a supported layout and policies that permit extensions.

Additional infrastructure cost is ₹0. The optional backend remains on the existing Render Free configuration. Store signing, listing review, and publication remain separate.

Phase 10 should prioritize signed-in provider verification, minimum-version and assistive-technology coverage, and recovery testing for background expiration and signed rule distribution.
