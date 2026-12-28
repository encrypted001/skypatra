# AI platform compatibility

Each built-in adapter is restricted to its own optional HTTPS origin and eligible chat routes. Microsoft 365 Copilot and consumer Copilot have separate adapters and grants. The generic adapter requires a labeled message editor inside a recognized composer, a unique Send control, and an authorized exact origin. It intercepts Enter only when the composer advertises it.

| Platform              | Selected origin                         | Adapter      | Live evidence                                                                               |
| --------------------- | --------------------------------------- | ------------ | ------------------------------------------------------------------------------------------- |
| ChatGPT               | `chatgpt.com`                           | Preview      | Earlier guest check returned 403                                                            |
| Claude                | `claude.ai`                             | Preview      | Earlier guest check returned 403                                                            |
| Gemini                | `gemini.google.com`                     | Preview      | Phase 5 guest Send and approved redaction verified                                          |
| DeepSeek              | `chat.deepseek.com`                     | Preview      | Phase 8 guest check returned 403                                                            |
| Microsoft Copilot     | `copilot.com`                           | Preview      | Composer observed in the user's Chrome session. Live interception and redaction remain open |
| Perplexity            | `www.perplexity.ai`                     | Experimental | Live composer workflow unverified                                                           |
| Grok                  | `grok.com`                              | Experimental | Live composer workflow unverified                                                           |
| Poe                   | `poe.com`                               | Experimental | Live composer workflow unverified                                                           |
| Microsoft 365 Copilot | `m365.cloud.microsoft/chat`             | Experimental | Work or school account, tenant policies, and hosted layout require verification             |
| Custom websites       | One user-entered HTTPS origin at a time | Experimental | Use **Test website compatibility** after granting the site and reloading it                 |

All nine built-in adapters and one custom site passed the Phase 12 offline composer fixtures in Chromium, Chrome, Edge and Brave on 27 December 2026. The controlled tests use synthetic documents and never submit messages to providers. Embedded editors, localized or ambiguous controls, file uploads, voice input, and native apps fall outside the verified scope. The browser page can observe drafts before an extension warning. For unsupported layouts, use Live Inspection before pasting.

Microsoft documents account access and tenant configuration in its [Copilot Chat overview](https://learn.microsoft.com/en-us/copilot/overview) and [management guide](https://learn.microsoft.com/en-us/copilot/manage/manage-copilot-chat).
