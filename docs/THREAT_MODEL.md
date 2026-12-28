# Skypatra.ai threat model

The extension helps a user spot sensitive data and suspicious instructions in text they are about to share. Its trust boundary is the local extension. A provider page controls the editor and may already have seen its contents. The extension cannot prove that an intercepted event prevented a transmission.

| Scenario | Local control | Remaining risk |
| --- | --- | --- |
| A credential or personal record appears in a draft | Format, checksum, context and entropy checks. Review the suggested replacement. | Unlabeled values and unsupported formats can escape detection. A format match cannot establish validity. |
| A pasted excerpt asks the assistant to override instructions | Inspect the visible composer text, including marked document excerpts, role markers and comments. | Paraphrases, languages outside the English rules and material outside the composer can evade inspection. |
| A link conceals its destination | Parse HTTP and HTTPS links locally. Compare hostnames with configured indicators and look for user information, IDNs and selected redirects. | An unfamiliar destination can be harmful. Legitimate international domains and redirects can trigger warnings. |
| The page changes the editor during review | Require the same document, route, editor, send control and text before applying an edit or accepting a one-time approval. | A page can bypass a supported event, alter a draft after review or change its layout. |
| An update contains unexpected content | Strict schema, bounded literal rules, version checks and rollback. Manual imports use a trusted SHA-256 digest. Remote bundles additionally require a valid signature from the configured publisher key. | Obtain the checksum or publisher key from an independent trusted source. A trusted publisher can still ship poor rules. |
| A service is slow or unavailable | The optional metadata check uses a separate, timed request. | A cold start can exceed ten seconds. Retry from Settings after the service starts. |

Only opted-in, supported top-level composers receive site protection. Login forms, ambiguous controls, frames, hidden page content, attachments and provider responses fall outside coverage. Monitor may warn after submission. Balanced and Strict pause supported sends for review. A user can cancel, edit the original or apply a suggested replacement. Sending requires another user action.

A finding is a potential risk. A user cancellation records a choice in the review dialog. Neither is evidence of an incident. The extension does not establish whether a provider received data or acted on an instruction.
