# Data detection

SkyPatra AI Phase 2 runs the same local detector in Data Protection, Live Inspection, and the toolbar's Quick Inspection popup. The rules cover selected personal identifiers, payment and bank data, and technical credentials. Results help users decide what to remove before sending text to an AI application.

## Interpreting results

| Label            | Meaning                                                              |
| ---------------- | -------------------------------------------------------------------- |
| Suspected match  | Context or shape suggests a sensitive value.                         |
| Format checked   | The value passed the bundled structural checks for that rule.        |
| Checksum checked | The value also passed a numerical checksum for its supported format. |

These labels describe the checks applied. They establish neither authenticity nor issuance, account ownership, reachability, current validity, or compromise. Rule confidence is qualitative. A high confidence match can still be a synthetic fixture or benign value.

Each finding has an identifier unique within its scan, a category and broader group, sensitive data type, rule identifier, severity, confidence, validation status, fixed masked evidence, explanation, action, and half-open UTF-16 offsets `[start, end)`. Overlapping rules resolve to a single displayed item. Offsets describe the representative rule's value, while redaction covers the full overlapping region. Up to 250 findings are rendered. Counts, aggregate risk, and redaction include every retained region.

- **Low** covers information with limited direct impact, such as a standalone IP address.
- **Medium** covers information that typically warrants review, such as an email address or banking routing code.
- **High** covers higher-impact identity, financial, and credential candidates.
- **Critical** includes likely passwords, private keys, several authentication types, or high-severity identity and financial matches within 160 UTF-16 code units of each other.

## Inspection controls

In **Security Policies**, or in **Detection settings** on Data Protection, users can enable individual categories, choose per-category severity overrides, set a size limit between 1,024 and 32,768 UTF-16 code units using the supplied presets, and exclude individual packaged rules. Existing settings carry over from Phase 1. New types are enabled for upgraded profiles.

**Allow this value** uses the masked finding's position to allow an exact value for the same detected type in the current text once the user reruns the scan. An unrelated rule may still redact an overlapping match. The allowlist is cleared when the text changes, the user clears or removes allowances, or the user leaves the view. Saved exclusions contain packaged rule identifiers only.

The engine checks context within a small surrounding window, uses Unicode-aware boundaries where relevant, avoids repeated default placeholders, and rejects oversized input without producing a truncated result. Fixed expressions and linear checks bound scanning work. A worker watchdog provides cancellation if a scan stalls.

See [rule details](DETECTION_RULES.md), [measured limitations](PHASE_2_TEST_REPORT.md), and [privacy controls](PRIVACY.md).
