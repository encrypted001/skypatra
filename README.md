# Skypatra.ai

**Secure Intelligence. Protected Data.**

Skypatra.ai 0.14.0 is a Phase 14 release candidate. See the [Phase 14 report](PHASE_14_REPORT.md), [production readiness decision](PRODUCTION_READINESS_REPORT.md), [release notes](CHANGELOG.md) and [checksums](releases/SHA256SUMS-0.14.0.txt).

Skypatra.ai inspects text locally for sensitive data, credentials, and instruction risks. The extension offers opt-in protection previews for nine AI platforms and authorized custom HTTPS sites. The dashboard and popup include a manual inspector that works offline.

## Check a page for suspicious indicators

Open the toolbar popup on an HTTP or HTTPS page and select **Check current page**. Skypatra.ai checks the top-level document for misleading links, redirect hints, unusual script sources, risky form destinations and pressure tactics. The result explains each indicator. A legitimate sign-in flow can trigger a warning, and a clean result cannot establish safety.

The popup shows a 0–100 score, contributing evidence and confidence. A list match identifies a source entry. It does not independently confirm malicious activity. The scanner skips editable text and form values. Page checks work offline. If you enable audit history, findings are stored locally without URLs. You can also report a false positive locally.

## Website intelligence

Open **Website intelligence** in the dashboard to import a reviewed domain list, set the warning threshold or add exact-host exceptions. The database starts empty. Optional blocking uses a separate browser permission and applies only to active, listed hosts. You can pause blocking for 15 minutes. Configure a trusted Render service in Settings to enable manual or daily list updates.

See the [feed format and architecture](THREAT_INTELLIGENCE_ARCHITECTURE.md), [source review](THREAT_FEED_SOURCES.md) and [Phase 12 report](PHASE_12_REPORT.md).

## Load the extension in Chrome

The unpacked build is in `dist/`. To rebuild from source, use Node.js 24 LTS and npm.

```sh
npm ci
npm run build
```

1. Open `chrome://extensions` in Chrome 120 or later.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose the project's `dist` folder.
4. Open **Skypatra.ai** from Chrome's Extensions menu. Its toolbar action opens Quick Inspection. Select **Dashboard** for the full console.
5. Open **Data Protection** or **Live Inspection**, or use the popup directly. Enter text, and select **Inspect text**. Try the synthetic example `password=Only-A-Synthetic-Fixture contact@fixture.example`.
6. Review the findings and redacted output before copying. Use **Clear** to discard the text and results. Live Inspection shows the matched rule and the action to take.

Use **Security Policies** or **Detection settings** to configure AI Threat Protection, redaction, and the input limit. Choose **Allow this value** on a reviewed finding to skip identical values of that type in the current text and rerun the scan. **Settings** controls whether inspection summaries are saved locally. **Audit Logs** shows and deletes those summaries.

Inspect and review redacted output before sharing. Context, format, and checksum checks can flag plausible candidates. Instruction checks use English-language heuristics and can miss unsafe instructions or flag benign wording. The extension preserves instruction text in the preview and can require a review before copying. Browser previews cover the composer and send methods listed in the compatibility matrix. Use manual inspection when no supported control is available.

## Enable a website preview

1. Open the dashboard **Security Overview** and find **AI website protection**.
2. Turn on **Automatic website inspection**. Select **Grant access and enable** for the specific site you want to use and accept Chrome's site permission.
3. Reload the provider tab. Open the toolbar popup from that tab to check the current adapter status.
4. Try an inert synthetic prompt. On matched send controls, review the local result. Apply redaction if offered, review the editor, and use the website's Send control again.
5. Disable a site, revoke access, or turn off the master switch from the dashboard. Clear opt-in history in **Audit Logs**.

For custom sites, enable **Universal Protection**, add an exact HTTPS hostname, grant that site's access, and reload the site. Use **Test website compatibility** to check whether the open page exposes a recognized composer. **Settings → Transfer settings** exports or imports preferences with a confirmation step.

See the [browser-specific build and installation guide](docs/BUILD_GUIDE.md), [AI platform compatibility](docs/AI_PLATFORM_COMPATIBILITY.md), and [Phase 9 report](docs/PHASE_9_REPORT.md).

The **Diagnostics** page provides an on-device worker self-test and a manually exported status report. See the [security audit](SECURITY_AUDIT.md), [Phase 14 measurements](LOAD_TEST_REPORT.md), [detection results](DETECTION_ENGINE_REPORT.md) and [roadmap](ROADMAP.md).

## Run the checks

```sh
npm run typecheck
npm run lint
npm run format:check
npm run test:coverage
npm run build
npx playwright install chromium --no-shell
npm run test:e2e
npm run benchmark
npm run benchmark:quality
node --import tsx scripts/site-benchmark.ts
npm audit
```

The smoke test loads the production extension in a fresh Chromium profile and takes the browser context offline. The benchmark runs the standalone TypeScript engine with synthetic fixtures. Its measurements exclude worker startup and UI rendering. It reports separate data and instruction accuracy, engine and ruleset timings, process CPU use, and sampled heap and RSS. Unit-test examples and evaluation fixtures are kept separate.

The formatting gate covers maintained browser code, test and build scripts, and release configuration. Historical reports and generated audit evidence are outside that gate. After the Firefox build, use `npm run test:firefox` for the supported offline smoke harness. Set `SKYPATRA_TEST_FIREFOX` to the installed or Playwright Firefox executable when it is not on PATH. The legacy GeckoDriver script is outside the supported release checks.

The optional FastAPI metadata service has separate setup and tests. The checked-in Blueprint targets Render Free. [Infrastructure](INFRASTRUCTURE_ARCHITECTURE.md) · [Deployment guide](DEPLOYMENT_GUIDE.md) · [Backend setup](backend/README.md)

To generate production browser ZIPs, run `npm run build:all` and `npm run package:browsers` with Node 24 and Python 3.14 available. The Chrome candidate is `releases/skypatra-0.14.0-chrome.zip`. Use the [beta test plan](BETA_TEST_PLAN.md) and the [release checklist](RELEASE_CHECKLIST.md) before distribution.

## Project documents

- [Architecture and trust boundaries](ARCHITECTURE.md)
- [Security and Chrome permissions](SECURITY.md)
- [Privacy and local data controls](PRIVACY.md)
- [16-phase roadmap](ROADMAP.md)
- [Phase status](PHASE_STATUS.md)
- [Detection and policy guide](DATA_DETECTION.md)
- [Packaged rule catalogue](DETECTION_RULES.md)
- [Secret detection guide](SECRET_DETECTION.md)
- [Redaction strategies](REDACTION_ENGINE.md)
- [Security policy actions](SECURITY_POLICIES.md)
- [Phase 3 tests and benchmarks](PHASE_3_TEST_REPORT.md)
- [Prompt injection detection](PROMPT_INJECTION_DETECTION.md)
- [AI threat engine](AI_THREAT_ENGINE.md)
- [Threat classification](THREAT_CLASSIFICATION.md)
- [Phase 4 tests and benchmarks](PHASE_4_TEST_REPORT.md)
- [Provider adapter architecture](PROVIDER_ADAPTERS.md)
- [Browser protection workflow](BROWSER_PROTECTION.md)
- [Chrome permissions and consent](PERMISSIONS.md)
- [Provider compatibility matrix](COMPATIBILITY_MATRIX.md)
- [Phase 5 tests and measurements](PHASE_5_TEST_REPORT.md)

## Skypatra.ai 0.9.0

Build packages for Chrome, Edge, Brave, Firefox and Opera with `npm run build:all` and `npm run package:browsers`. See the [build guide](docs/BUILD_GUIDE.md), [browser compatibility](docs/BROWSER_COMPATIBILITY.md), [platform compatibility](docs/AI_PLATFORM_COMPATIBILITY.md) and [Phase 9 report](docs/PHASE_9_REPORT.md).

In **AI Providers**, enable **Universal Protection** and grant an exact custom HTTPS website if you want to try the generic adapter. In **Settings**, use **Transfer settings** to move your configuration between browsers. Import requires confirmation.

[Phase 8 verification](docs/PHASE_8_REPORT.md) · [Detection engine](docs/DETECTION_ENGINE.md) · [Threat model](docs/THREAT_MODEL.md) · [Privacy](docs/PRIVACY_ARCHITECTURE.md) · [Phase 7 report](docs/PHASE_7_REPORT.md)

Choose Monitor, Balanced or Strict in AI Providers. Settings provides local domain indicators, verified JSON imports, rollback and history retention. Balanced is the default for enabled sites.

Privacy Center brings together history retention, local JSON export, deletion, settings reset and optional service controls. Manual inspection can open a local text file. Website paste warnings are available as a separate opt-in.

Use Overview for local activity, AI Providers for site controls and Settings for onboarding, history and optional metadata checks. Popup group switches change the shared detection policy. Enabling a group selects every category in it. Use Security Policies for individual choices.

[Phase 6 verification](PHASE_6_TEST_REPORT.md) · [Brand](BRAND_GUIDELINES.md) · [Migration](BRAND_MIGRATION.md) · [Design](DESIGN_SYSTEM.md) · [UI architecture](UI_ARCHITECTURE.md)
