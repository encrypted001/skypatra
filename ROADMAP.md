# Roadmap to Version 2.0

The phases below are planned development milestones. Provider availability depends on individual implementation, consent, and testing. The project targets a zero additional development and infrastructure budget. See [Phase status](PHASE_STATUS.md) for the current release state.

| Phase | Scope and exit criterion                                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Local foundation. Ship an unpacked dashboard with manual inspection, redaction, category policy, optional local audit history, and tested metadata endpoints.                                                             |
| 2     | Local DLP. Ship personal, financial, and technical rules, context and checksum checks, redaction, configurable policies, a popup, and synthetic accuracy and performance measurements.                                    |
| 3     | Advanced local secret detection and redaction. Ship versioned provider rules, contextual entropy, policy actions, safe copy controls, and measured synthetic accuracy and performance.                                    |
| 4     | Local AI threat protection. Combine manual prompt injection, jailbreak, disclosure and tool-risk signals with local data protection, policy handling, and measured tests.                                                 |
| 5     | Local browser-protection previews for ChatGPT, Claude, Gemini, DeepSeek, and Microsoft Copilot. Verify site permissions, consent, composer flows, and audit privacy in controlled fixtures. Track live checks separately. |
| 6 | SkyPatra AI rebrand, dashboard, extension UX and local verification. |
| 7     | Gemini adapter. Validate supported compose flows and browser navigation behavior.                                                                                                                                         |
| 8     | DeepSeek and Microsoft Copilot adapters. Verify each domain scope, composer flow, and consent independently.                                                                                                              |
| 9     | Cross-browser builds, opt-in protection for new AI adapters and authorized custom HTTPS sites, and portable settings. Track browser and live-provider verification separately. |
| 10 | Diagnostics, scan and UI performance, core coverage gates and verified browser packages. |
| 11 | Local phishing indicators, password disclosures, privacy boundaries, backend recovery and browser validation. See the [release report](PHASE_11_REPORT.md). |
| 12 | Explainable website scores, opt-in local threat lists, navigation controls and a measured classifier experiment. See the [Phase 12 report](PHASE_12_REPORT.md). |
| 13 | Expand independent evaluation, validate licensed sources and signed updates, test native permission and live provider flows, and measure extended browser sessions. |
| 14 | Production infrastructure, release validation, deployment preparation and Chrome Web Store readiness. [Phase 14 report](PHASE_14_REPORT.md) |
| 15 | Proposed release validation. Resolve Phase 14 gates, verify a legally usable threat source, and review authorized hosted and native browser evidence before promotion. |
| 16 | Plan Version 2.0 after release gates close. Evaluate AI Gateway and Agent Access against consent, budget and data-boundary requirements before implementation. |
