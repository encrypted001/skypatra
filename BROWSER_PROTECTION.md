# Browser protection

Open **Security Overview** and enable automatic inspection and one provider site. Reload its tab, then use the provider's normal send control. The browser checks only the identified prompt editor on a recognized trusted send intent, using the same disclosure, secret, redaction, and instruction rules as manual inspection. The popup reports the current site's capability. Manual inspection remains available for pages that cannot be identified reliably.

## Review actions

| Effective action | Browser behavior                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Allow            | Review the local result, return to the editor, and send again. A one-use approval applies only to the unchanged composer snapshot.                                |
| Warn             | Inspect the masked warning and explicitly choose whether to continue. The extension returns focus to the composer.                                                |
| Redact           | Apply the proposed replacements explicitly. Review the new composer text and make a fresh send attempt.                                                           |
| Review required  | Read the masked findings and acknowledge the review, or cancel and edit the prompt. Sensitive matches selected for redaction require the approved redaction flow. |

The extension never submits on the user's behalf. Alerts render static evidence and explanations inside a closed Shadow DOM modal. Use Tab to reach actions and Escape to cancel. The original prompt is reviewed in the existing website editor. Redaction uses text setters and dispatches an input notification. A framework that reverts the editor might require manual editing. A provider can render attachments or other records outside the composer, and those are outside this inspection scope.

The extension records cancellation only after a supported cancelable DOM event reports cancellation. It does not confirm provider receipt or network prevention. Event counts describe recorded cancellations at this capture point. Browser previews cannot protect other send methods or the underlying model. On timeout, ambiguity, or oversize input, use manual inspection. Composer approvals expire after 30 seconds and are discarded on edits, navigation, or policy changes.

## Local operation

The preview runs without Render. The service worker handles browser inspection off the page thread. Recent events and provider counts reflect opt-in scans present in local IndexedDB. Approved redactions are counted only after the editor value is observed to match the replacement. A canceled event retried against an unchanged cached result does not add a second scan count.
