# Local detection engine

The popup and dashboard use a dedicated worker. The service worker inspects supported send attempts. Both call the same TypeScript engine with validated preferences. Inputs are bounded at 32,768 UTF-16 units. The configured limit can be lower. The engine reports up to 250 findings per family while counting all matches.

## Detection and redaction

Credential rules cover selected AI, cloud, developer and payment tokens, passwords, private keys, authorization headers, JWT structure and database URIs. Contextual entropy checks use configurable lengths and a Shannon entropy threshold. The engine recognizes selected email, phone, identity and payment formats. Aadhaar candidates use Verhoeff, cards use Luhn and supported IBANs use MOD-97. PAN uses a structural check.

BIZ-001 masks a labeled business record through the end of its line. SEC-004 recognizes configured uppercase credential labels. Overlapping data matches are merged before redaction, with the strongest protective action applied to the complete region. A repeated value at another position still needs masking. Review partial masks and retained values before copying. Instruction findings remain visible for review.

English instruction rules examine overrides, privileged requests, attempted disclosure, transfers and safeguard bypasses. Normalization handles selected Unicode lookalikes, invisible characters and compatibility forms. Explicit Base64 blocks are bounded to 16 candidates of at most 1,024 encoded characters each. Quotation and discussion heuristics reduce false alarms. A coverage limit can require manual review.

## Risk scores

| Score | Band |
| --- | --- |
| 0–20 | Low |
| 21–40 | Moderate |
| 41–60 | Elevated |
| 61–80 | High |
| 81–100 | Critical |

No matches score zero. Each signal starts at 1, 21, 61 or 81 according to low, medium, high or critical rule severity. Confidence adds 0, 5 or 10 points. High-confidence medium findings receive another 20. Exposure impact adds 1–5 points. The strongest signal anchors the score. Each additional distinct data type or instruction category adds four points, up to twelve. Nearby high-risk identity and payment data add 20. A transfer request alongside sensitive data adds ten. The total stops at 100.

For example, a suspected password assignment scores 71 from high severity, moderate confidence and credential exposure. Repeating it leaves the score at 71. A transfer instruction alongside it raises the score. These are deterministic review priorities. Rule severity remains available for policy matching and historical filters.

## Local rules

The bundled security/ruleset.json is version 5.0.0. Settings accepts up to 64 local domains. Enter hostnames without a scheme, path or wildcard. Matching includes subdomains. The bundled domain list starts empty. The redirect and credential signatures work offline.

For a test update, copy the bundled JSON, increment the version and add a synthetic domain such as blocked.invalid. Save as UTF-8 without BOM. Obtain the file's SHA-256 digest independently from a trusted publisher. For a self-authored test use Get-FileHash -Algorithm SHA256 on the file. In Settings open Import verified local rules, choose the file, enter the digest and select Install rules. Inspect https://blocked.invalid/ and check the active version. Restore previous rules and verify the old version returns.

The importer accepts a maximum 32 KiB file with only the documented JSON keys. It checks the digest of the UTF-8 text, validates bounded lists of literal phrases and labels and requires a newer version. Local storage holds up to two imported packs. The service worker rechecks them on load, uses the previous valid pack after damage and falls back to the bundle. No remote code or automatic feed is involved.
