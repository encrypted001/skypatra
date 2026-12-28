# Security policies

Open **Detection settings** from Live Inspection or Data Protection, or use **Security Policies**. The popup applies the saved settings. The scanner takes a policy snapshot per scan. If settings change, rerun the inspection before copying the output.

## Sensitive data actions

| Action          | Preview and copy behavior                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| REDACT          | Applies the selected strategy. This is the default action.                                                                    |
| REVIEW_REQUIRED | Fully masks the affected range and requires a fresh per-scan confirmation before the extension can copy output.               |
| WARN            | Flags the finding and leaves its value in the preview. The extension's copy button is disabled while warn-only values remain. |
| ALLOW           | Retains the matched value under an explicit rule. Copy requires a fresh per-scan confirmation.                                |

Conditions can combine detection category, secret or data type, severity, rule confidence, and packaged rule ID. Every selected condition must match. The rule with the most matching fields wins. For a tie, the earliest saved rule wins. ALLOW requires both a specific packaged rule ID and a specific data type. Overlapping distinct ranges use the strongest action, ordered from REVIEW_REQUIRED through REDACT, WARN, and ALLOW.

**Allow this value** is a narrower exception for the current text. It uses reviewed positions and the issuing rule to find exact repeats without retaining a raw-value allowlist. Editing or clearing text, removing allowances, or leaving the inspection view drops these positions. If they leave values in output, the same copy confirmation applies. Rules matching different overlapping spans can still mask that region.

Settings are validated locally. They contain only packaged identifiers, selectors, actions, and numeric thresholds. Disabling a rule or category prevents its findings. Severity overrides change how a match is rated. Copy controls apply to the extension button. Users can still select text manually in the browser, including from the original text field.

## AI Threat Protection actions

Enable the categories individually and combine threat category, severity, rule confidence, and packaged rule ID in a policy. The policy combines selectors with AND. The strongest matching action wins, independent of save order. Low and medium findings default to WARN. High and critical findings always require review while their categories are enabled.

| Action          | Effect on instruction findings                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| ALLOW           | Requires a specific rule ID. Keeps the finding and severity visible. If no stronger match applies, this finding adds no copy confirmation. |
| WARN            | Shows the explanation and requires the user to review the preview before copying.                                                          |
| REVIEW_REQUIRED | Marks the finding for manual review and requires explicit per-scan confirmation before copying.                                            |
| REDACT          | Applies to sensitive data and credentials through their own policy. The instruction policy rejects it.                                     |

Instruction findings leave the original wording in the preview unless it is independently covered by a data-redaction region. An instruction allowance cannot restore redacted data or override data copy restrictions. Changes to either policy invalidate the previous result in the inspection view.
