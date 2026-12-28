# Architecture

SkyPatra AI 0.6.0 has two independent runtimes. The Chrome extension performs manual and opt-in composer inspection on-device. The optional FastAPI runtime exposes only service and ruleset metadata.

## Extension data flow

1. The user submits text through Data Protection, Live Inspection, or Quick Inspection in the popup. The shared React inspection panel sends text, a policy snapshot, and reviewed positions directly to a dedicated bundled worker.
2. The worker validates the message and runs the pure TypeScript engine. Versioned provider rules, existing DLP rules, and bounded context and entropy checks emit position ranges. The engine deduplicates exact ranges, selects configured policy actions, and resolves overlaps. Redaction covers the union of each protected region, and export metadata reflects any retained or review-required values. The prompt scan uses bounded Unicode normalization with original positions and examines supported encoded blocks. The policy evaluates the data and instruction findings. Severity considers rule and policy settings and nearby sensitive combinations.
3. The initiating surface receives masked findings, original instruction positions, redacted output, and measured engine duration. It uses React text rendering and read-only text controls for untrusted output. Editing, clearing, leaving the scan view, or closing the popup discards the scoped allowlist. Clearing or leaving the view drops the UI's references to input and results. The worker ends after inspection or timeout.
4. If the user opted in, the initiating surface sends a count, risk level, measured duration, and one representative rule, category, severity and action through Chrome Runtime. The Manifest V3 service worker validates the message and the sender and rechecks consent before storing the summary. Chrome local storage holds versioned preferences, catalog-backed rule exclusions, and typed redaction and entropy settings. The dashboard derives inspection metrics from opt-in audit records. The preferences reader preserves explicitly enabled Phase 1 types and fills in new Phase 2 types when reading the older schema. IndexedDB keeps at most 200 audit entries, pruning the oldest entry within the write transaction.

## Code boundaries

| Component          | Location                                     | Responsibility                                                                                                                          |
| ------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Security engine    | `security/`                                  | Strict input and policy validation, contextual matching, validation checks, deduplication, severity aggregation, masking, and redaction |
| Detection rules    | `security/rules/`                            | Fixed expressions, human-readable explanations, and bundled ruleset version                                                             |
| Dashboard          | `extension/src/`                             | Overview, Data Protection, Live Inspection, Quick Inspection popup, audit history, and policy controls                                  |
| Runtime messaging  | `extension/src/messages.ts`, `background.ts` | Zod contracts, dashboard and popup sender validation, ordered local mutations                                                           |
| Storage            | `extension/src/storage/`                     | Preferences in Chrome local storage and bounded audit records in IndexedDB                                                              |
| Provider adapters  | `extension/src/providers/`                   | Top-frame composer adapters, isolated controller, alert, local broker and authorization                                                 |
| Inference boundary | `extension/src/inference/`                   | Future cancellable local inference interface                                                                                            |
| Optional backend   | `backend/`                                   | Health, release status, and ruleset version                                                                                             |
| Automated tests    | `tests/`, `backend/tests/`                   | Engine, messaging, browser smoke, and API checks                                                                                        |

## Website inspection data flow

1. The dashboard or toolbar popup asks Chrome for one optional origin. The service worker registers one bundled script for the authorized provider when both the site setting and master switch are enabled. Registration targets the top frame, isolated world, and document start.
2. The adapter binds a unique recognized editor and send control in the same composer. The controller captures eligible trusted clicks or advertised Enter intents. The browser cancellation result gates all processing. It forwards bounded composer text to the extension's service worker only after local cancellation.
3. The broker validates the top-frame sender, exact origin, chat route, extension identity, site settings and permission. It applies the existing rules and browser-specific toggles. The result sent back contains masked cards and, when available, an in-memory redaction replacement. Website traffic follows the provider's normal handling only when the user performs a fresh send action.
4. The controller asks the user before including a redacted replacement in the existing composer. It invalidates approval when text, navigation, settings, or permissions change. Opt-in audit records contain allowlisted provider metadata and measured counts. An ephemeral receipt associates a confirmed edit with its scan without persisting the document ID.

## Future Version 2 inference

Evaluate lightweight quantized models with Transformers.js and ONNX Runtime Web in a dedicated worker. Evaluate WebGPU acceleration when available and a locally bundled WebAssembly fallback. Model selection, licensing, accuracy benchmarks, updates, and extension review belong to later phases. The reserved interface accepts text, source, locale, and a cancellation signal and returns source positions, model version, and ordinal confidence. Phase 4 ships only the rule backend.

## Future authenticated rule updates

Keep the package ruleset as the offline baseline. Evaluate signed and versioned rule bundles using an established verification library, a pinned trusted signing key, strict schema and size bounds, version and expiration checks, atomic activation, and recovery to the last verified ruleset. Define a constrained declarative rule format with bundled operators. Ship engine changes through extension releases. Phase 4 reads rules exclusively from its packaged code and performs no update requests.

See [AI threat engine](AI_THREAT_ENGINE.md) for the normalization, policy, and report boundaries.

See [UI architecture](UI_ARCHITECTURE.md) for dashboard and popup data flows.
