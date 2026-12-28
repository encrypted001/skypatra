# AI threat engine

The worker validates submitted text and a snapshot of local preferences. The combined TypeScript pipeline evaluates existing personal, financial, and credential probes on original text, checks instructions in a normalized view, deduplicates ranges, applies both policy sets, and builds the assessment and redaction preview. The dedicated worker is terminated after a result or an eight-second timeout. No inspection network connection, backend request, provider API, or model is required.

## Normalization and evidence

- The configured limit is at most 32,768 UTF-16 units. A grapheme-aware pass uses NFKC, lowercase, whitespace normalization with line boundaries, selected lookalike substitutions, and removal of selected invisible characters. Original input remains in the initiating view.
- Each normalized UTF-16 unit maps to the original grapheme or collapsed whitespace span. Invisible prefixes and embedded invisible characters extend the relevant original range. Normalization caps output at four times the source length and asks for review if the bound is hit.
- A single decoding pass examines the first 16 labelled Base64 candidates with at most 1,024 Base64 characters each. It requires padded standard-alphabet data when padding is needed and valid UTF-8 with text controls limited to tabs and newlines. A decoded finding points to the entire original block. There is no recursive decoding, evaluation, or HTML rendering of inspected text. Data redaction checks the original input and may miss encoded secrets.
- Rule expressions are fixed and instruction context is bounded. Exact duplicates from one rule and source span collapse. Distinct rules and data matches can describe the same original area. Threat findings expose static summaries and offsets, and data findings keep fully masked evidence.

## Local storage and future compatibility

The initiating page holds raw text and previews in memory. Runtime audit messages contain only validated metadata. The service worker rechecks consent and writes at most 200 events in IndexedDB. The optional metadata API retains its three existing GET routes.

Version 2 can implement the reserved cancellable classifier interface using bundled Transformers.js or ONNX Runtime Web assets. Evaluate quantization, model licensing, multilingual and contextual calibration, bounded CPU and memory budgets, WebGPU with CPU or WASM fallback, and consistent source offsets. Benchmark separately by language and context. Keep heuristic findings available offline if the classifier is unsupported, unavailable, or cancelled. No ML components are installed in this phase.
