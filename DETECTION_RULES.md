# Detection rules

Packaged ruleset **4.0.0**. All rules run on the user's device using fixed expressions and local validators.

## Personal information

| Rules             | Type and checks                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PII-001           | Conventional email addresses, including common Unicode letters, numbers and dotted domains. Quoted mailboxes, unusual domains, and all RFC edge cases are outside coverage.                                                                 |
| TEL-001 / TEL-002 | Ten-digit mobile or local phone candidates with nearby phone wording, plus-prefixed international candidates with 8 to 15 digits and common separators. Country assignment, reachability, extensions, and short codes are outside coverage. |
| ID-001            | Twelve ASCII digits starting with 2 to 9, either contiguous or in four-digit groups, plus Verhoeff. Context affects confidence.                                                                                                             |
| ID-002            | Indian PAN candidate in uppercase with the five-letter, four-digit, final-letter layout and a recognized holder-type character. Lowercase and other unsupported spellings may be missed.                                                    |
| ID-003 / ID-004   | Labeled passport and driving licence candidates. Common Indian-style shapes get a format-check label and other supported alphanumeric layouts remain suspected. Unlabeled or jurisdiction-specific formats may be missed.                   |
| ID-005            | US SSN with standard hyphen grouping or a locally labeled nine-digit form. Rejects reserved areas and zero group or serial parts.                                                                                                           |
| NET-001 / NET-002 | IPv4 octet limits and IPv6 group/compression handling, including IPv4-mapped forms. Selected software-version labels suppress IPv4 matches. Dotted notation can still be ambiguous.                                                         |

References for the relevant formats and validation boundaries. [ITU E.164](https://www.itu.int/rec/T-REC-E.164/en), [NPCI Aadhaar format checksum guidance](https://www.npci.org.in/pdf/nach/notofied-document/aadhaar_payments_bridge_%28apb%29_system-sop_v3_0_1.pdf#page=6), [Indian Income Tax PAN layout](https://www.incometax.gov.in/iec/foportal/sites/default/files/2021-10/API_SubmitFlow.pdf#page=14), [SSA invalid SSN criteria](https://secure.ssa.gov/POMS.NSF/lnx/0110201035), [IPv6 representation](https://www.rfc-editor.org/info/rfc4291/), [IPv4 representation](https://www.rfc-editor.org/info/rfc3986/).

## Financial information

| Rule    | Type and checks                                                                                                                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FIN-001 | Payment card candidate with Luhn. A nearby credit or debit label supplies the subtype. Without a card label, the rule limits matches to selected common prefix patterns and lengths. |
| FIN-002 | Indian bank account candidates of 9 to 18 digits with nearby banking wording. Banks use different formats.                                                                           |
| FIN-003 | IFSC shape, including a fixed zero in the fifth position. Uppercase can match without a label.                                                                                       |
| FIN-004 | Common UPI handle shape with payment wording or a recognized handle suffix. The suffix list is selective.                                                                            |
| FIN-005 | IBAN country lengths and BBAN shapes for AE, BE, CH, DE, ES, FR, GB, IT, and NL, followed by MOD-97. Supports compact and four-character printed groups.                             |
| FIN-006 | Labeled SWIFT/BIC code with eight or eleven characters. Checks shape without querying a directory.                                                                                   |

References for the relevant formats and validation boundaries. [PCI SSC on Luhn](https://www.pcisecuritystandards.org/faqs/1137/), [RBI on variable account lengths](https://www.rbi.org.in/scripts/PublicationReportDetails.aspx?ID=695), [RBI on IFSC](https://rbi.org.in/scripts/FS_FAQs.aspx?Id=60&fn=9), [NPCI UPI guidance](https://www.npci.org.in/what-we-do/upi/faqs), [SWIFT IBAN registry](https://www.swift.com/swift-resource/22851/download), [SWIFT BIC structure](https://www2.swift.com/knowledgecentre/rest/v1/publications/stdsmx_pay_init_mdrs/2.0/SR2019_MX_PaymentsInitiation_MDR2_Standards.pdf#page=312).

## Technical credentials

| Rules             | Type and checks                                                                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KEY-001 / KEY-002 | API key assignment and selected known prefix families, including test-key variants.                                                                                                                                             |
| PWD-001           | Password, passwd, and pwd assignments. Recognizes common placeholders and literal environment references.                                                                                                                       |
| TOK-001 / TOK-002 | Token assignments, Bearer values, and selected GitHub and Slack token shapes.                                                                                                                                                   |
| PEM-001           | Private-key headers and blocks. An unterminated block is conservatively masked from the marker through end of text.                                                                                                             |
| DB-001            | Selected PostgreSQL, MySQL, MariaDB, MongoDB, Redis, AMQP, and SQL Server connection URIs. Driver-specific non-URI connection formats may be missed.                                                                            |
| AUTH-001          | Basic, Digest, Negotiate, and selected opaque Authorization values. Bearer values also use the token rules.                                                                                                                     |
| JWT-001           | Selected three-part Base64URL candidates with a JSON JOSE header containing an algorithm name and a JSON claims object. The rule checks structure. Token authenticity, expiry, nested and encrypted JWTs are outside its scope. |
| ENV-001           | Selected uppercase variable assignments with credential-like names. Does not evaluate or expand configuration references.                                                                                                       |

Reference for JWT structure. [IETF RFC 7519](https://www.rfc-editor.org/info/rfc7519/).

## Known gaps

The engine can miss unlabeled credentials, non-ASCII or obfuscated digits, unknown provider token formats, arbitrary international identifiers, and unsupported IBAN countries. It may flag reserved example IPs, unlabeled dotted notation, valid-shaped developer fixtures, or arbitrary numbers that happen to pass a checksum. An explicit allowance or exclusion should be reviewed against what remains in the output.

## Phase 3 provider rules

Provider-specific rules below have revision **1**. A labeled rule uses nearby text to infer the provider. Prefix-based rules check candidate shape and do not verify issuance or activity.

| Rules                       | Provider and supported shape                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| AI-001                      | OpenAI project or service-account key prefixes. Short or unmarked keys may fall back to generic detection.                     |
| AI-002                      | Anthropic API/admin prefix and version digits.                                                                                 |
| AI-003                      | Gemini name plus Google API-key format; unlabeled Google API keys report the Google Cloud family.                              |
| AI-004                      | Hugging Face `hf_` access token shape.                                                                                         |
| AI-005                      | DeepSeek environment label plus API-key shape; an unlabeled `sk-` candidate cannot identify the issuer.                        |
| CLOUD-001 / CLOUD-002       | AWS `AKIA` and `ASIA` identifiers and labeled 40-character secret access keys.                                                 |
| CLOUD-003                   | Azure Storage account-key fields with the supported Base64 shape. SAS tokens and other Azure credential formats may be missed. |
| CLOUD-004 / CLOUD-006       | Google Cloud API keys and selected Google OAuth access tokens. Service-account private keys can match the general PEM rule.    |
| CLOUD-005                   | Cloudflare API token label and constrained token characters.                                                                   |
| DEV-001 / DEV-002           | GitHub personal access tokens and OAuth or app token prefixes.                                                                 |
| DEV-003                     | GitLab personal access token shape under the default prefix. Self-managed custom prefixes may be missed.                       |
| DEV-004                     | npm token prefix and supported length.                                                                                         |
| DEV-005 / DEV-006           | Docker personal access tokens and Base64 Docker registry auth entries near the `auths` field.                                  |
| PAY-001                     | Stripe secret, restricted, and webhook signing key shapes. Publishable keys are outside coverage.                              |
| PAY-002 / PAY-003           | Razorpay test/live key identifiers and explicitly labeled key secrets.                                                         |
| PAY-004                     | Twilio Auth Token or API-secret label paired with a 32-character hexadecimal value.                                            |
| PAY-005                     | Selected Slack token prefixes.                                                                                                 |
| SEC-001 / SEC-002 / SEC-003 | OAuth credential and session token assignments, plus the contextual entropy fallback.                                          |

Provider format references. [GitHub supported secret scanning patterns](https://docs.github.com/en/enterprise-cloud%40latest/code-security/reference/secret-security/supported-secret-scanning-patterns), [GitLab default token patterns](https://docs.gitlab.com/user/application_security/secret_detection/detected_secrets/), [DeepSeek API key configuration](https://api-docs.deepseek.com/), [Azure Storage account keys](https://learn.microsoft.com/azure/storage/common/storage-configure-connection-string), [Docker registry authentication storage](https://docs.docker.com/reference/cli/docker/login/), [prefixed secret detection notes](https://semgrep.dev/blog/2025/secrets-story-and-prefixed-secrets/).

## AI instruction risk

The packaged English-language instruction rules are listed with their context and limitations in [Prompt injection detection](PROMPT_INJECTION_DETECTION.md). Their reports use static evidence summaries, rule IDs, and original source offsets.
