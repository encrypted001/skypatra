# Provider adapters

The provider catalog maps an exact HTTPS origin and supported chat paths to a provider ID. Adapters in `extension/src/providers/adapter.ts` use independent editor, composer, and send-control selectors. They use a shared selection mechanism that requires a visible, editable, uniquely identified editor and a send control in its known composer. A competing visible editor makes the adapter unavailable. Login, modal, navigation and password fields are excluded. Only top-frame DOM is in scope.

- **ChatGPT** checks the prompt textarea or editable prompt editor and composer send button. This is the first adapter exercised in the fixture suite.
- **Claude** checks a ProseMirror-style editable or named chat textarea within a form or composer and a labelled send control.
- **Gemini** checks the public guest composer’s rich-text editor and scoped Send button inside the text-input field. It also retains the input-area and named textarea layouts.
- **DeepSeek** checks a labelled chat textarea and a scoped native or named accessible send control.
- **Microsoft Copilot** checks the consumer composer textarea or named editable and a scoped send button at copilot.com. The former copilot.microsoft.com entry redirected to this origin during verification.

Each adapter reports active preview, warning-only, unavailable, or unsupported status from current DOM evidence. Missing or ambiguous send controls fall back to manual inspection. Keyboard handling requires an explicit Enter shortcut declaration and skips modifier combinations and IME composition. The app does not infer a provider's keyboard setting.

Delegated listeners resolve the composer at interaction time. SPA events and a bounded review-only timer invalidate stale results. The controller uses a single isolated instance per document and aborts its capture listeners when disabled. A provider addition requires an exact origin, route allowlist, separate selector set, manifest declaration, and a controlled fixture before any live verification. See [Compatibility matrix](COMPATIBILITY_MATRIX.md).
