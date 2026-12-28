# Advanced secret detection

SkyPatra AI 0.3.0 adds provider signatures, credential assignment checks, and bounded Shannon entropy to the existing local DLP engine. Findings describe possible exposure. The extension never authenticates with a detected value or checks whether a provider issued it.

## Signals

- **Format matched** means the value fit a packaged prefix, encoding, syntax, or checksum. A well-formed example may match.
- **Contextually likely secret** means a label, assignment, configuration structure, or nearby wording contributed to the finding. Provider names on this signal reflect the source label.
- **Unverified sensitive value** covers generic candidates such as passwords or malformed connection strings that warrant review.

Private-key blocks and strong token signatures generally get critical severity. Generic passwords, database URLs with credentials, and contextual provider secrets are high by default. Entropy-only candidates with qualifying labels are medium. AWS and Razorpay identifiers are low. The existing DLP severity overrides and aggregate risk checks still apply.

## Entropy

The analyzer measures Shannon entropy in bits per character over ASCII token bytes. The configurable default is 20 to 128 characters and 3.7 bits per character, with a hard ceiling of 256 characters. A candidate needs a credential-like assignment, at least three of four character classes, and enough entropy. Provider signatures are independent of the entropy setting. The heuristic skips UUIDs, known hexadecimal digest lengths, selected public or encoded-content labels, and documentation placeholders. It deliberately misses random values with no supporting context and secrets outside its alphabet, length, or label rules.

Each finding carries a stable rule identifier and fully masked evidence. Provider rules also report their rule revision. Inspection results and sanitized output remain in extension memory. Only opted-in counts and overall risk enter audit history.

See [documented provider formats](DETECTION_RULES.md), [redaction behavior](REDACTION_ENGINE.md), and [measured results](PHASE_3_TEST_REPORT.md).
