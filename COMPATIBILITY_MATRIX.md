# Provider compatibility matrix

The current preview checks one local fixture per provider and requires positive DOM evidence in the user's tab. The table separates fixture coverage from evidence collected on public guest pages. Signed-in variants, localized controls, and provider-specific keyboard preferences remain separate checks.

| Provider          | Official origin             | Fixture editor             | Submission methods in fixture                    | Actual website verification                                                                        |
| ----------------- | --------------------------- | -------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| ChatGPT           | `https://chatgpt.com`       | Textarea                   | Send click, advertised Enter, approved redaction | HTTP 403 in a clean session. Composer unavailable for testing.                                     |
| Claude            | `https://claude.ai`         | ProseMirror-style editable | Send click, advertised Enter, approved redaction | HTTP 403 in a clean session. Composer unavailable for testing.                                     |
| Gemini            | `https://gemini.google.com` | Rich-text editable         | Send click, advertised Enter, approved redaction | Guest Send click opened the masked alert offline. Approved redaction persisted in the live editor. |
| DeepSeek          | `https://chat.deepseek.com` | Chat textarea              | Send click, advertised Enter, approved redaction | Phase 8 guest visit returned HTTP 403. Live composer verification is open.                          |
| Microsoft Copilot | `https://copilot.com`       | Consumer chat textarea     | Send click, advertised Enter, approved redaction | Phase 8 guest visit returned HTTP 200 on copilot.com with sign-in links and no visible matching composer. |

Permission is optional and exact to the listed origin. Missing or ambiguous send controls, unadvertised keyboard shortcuts, login and account pages, frames, voice and attachment flows, browser shortcuts, and site variants outside the selectors can require manual inspection. Mobile and enterprise editions remain outside the fixture scope. See the [adapter notes](PROVIDER_ADAPTERS.md).

The domains and documented composer flow were researched from provider sources. [OpenAI Help Center](https://help.openai.com/en/articles/12677804-what-is-chatgpt-faq) · [Anthropic Help Center](https://support.claude.com/en/articles/8114487-what-interfaces-can-i-use-to-access-claude) · [Gemini Help](https://support.google.com/gemini/answer/14886647) · [DeepSeek announcement](https://api-docs.deepseek.com/news/news1210/) · [Microsoft Copilot terms and official domains](https://www.microsoft.com/en-nz/copilot/termsofuse)

Phase 8 verifies the exact registered origin after each separate site enablement in the offline Chromium harness. See the [Phase 8 verification report](docs/PHASE_8_REPORT.md).
