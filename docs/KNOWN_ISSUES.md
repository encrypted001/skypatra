# Phase 10 known issues

- Provider fixtures simulate supported Send buttons, advertised Enter shortcuts and dynamic layouts. Live layouts behind accounts, tenant restrictions, provider changes, iframes, voice, attachments and unsupported keyboard shortcuts remain outside those fixtures.
- Firefox supports local inspection in the installed-browser smoke. Its composer interception and native permission prompt need separate verification. Opera has a validated package and still needs a runnable local browser.
- Indirect paraphrases and unlabeled secrets may escape detection. A value may be correctly protected under a different rule category, such as a Bearer token classified as an access token.
- Background CPU, total per-extension process memory and multi-hour sessions need controlled runs. The six-minute offline test measured renderer JavaScript heap. Node benchmark RSS covers a separate process.
- The Render Free loss-of-service path was tested locally with simulated responses. A real Render cold start still needs a configured deployment and a dedicated check.
- Native toolbar UI, OS clipboard interactions and full screen-reader verification remain open. Playwright covers keyboard activation, review focus, accessible names and narrow layout in desktop fixtures.
