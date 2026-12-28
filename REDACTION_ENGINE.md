# Redaction engine

SkyPatra AI sorts matched UTF-16 ranges, selects the most specific rule for exact duplicate ranges, and merges partially overlapping ranges. The strongest applicable action governs a merged range. This prevents an overlapping allowance or partial mask from exposing the part covered by a stronger rule.

| Strategy                | Output                                                                                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full redaction          | Replaces the accepted range completely. The default keeps existing markers such as `[REDACTED_API_KEY]`.                                                                                                                |
| Category placeholders   | Uses markers such as `[API_KEY_REDACTED]`, `[EMAIL_REDACTED]`, `[PASSWORD_REDACTED]`, `[PRIVATE_KEY_REDACTED]`, `[TOKEN_REDACTED]`, and `[FINANCIAL_DATA_REDACTED]`.                                                    |
| Partial masking         | For a checksum-checked card, can show the last four digits. For a matching email, can show a common generic domain suffix. Technical credentials, merged partial overlaps, and review-required ranges are fully masked. |
| Consistent placeholders | Assigns generic ordinals such as `[SENSITIVE_VALUE_1]` in first-appearance order. An exact repeated value gets the same marker within that scan. No mapping survives a scan.                                            |

Full, category, and consistent strategies display no secret fragment. Partial applies only when explicitly selected. Finding cards use `[MASKED]` for every strategy. Where policy keeps a value, the preview can contain that value and the interface shows an export warning.

The engine copies untouched spans directly, preserving Unicode, line endings, indentation, and quotes around recognized values. It quotes whole numeric replacements in valid JSON and whole plain-value replacements in explicitly marked YAML documents. Malformed or unmarked structured input and arbitrary source code may require manual review of syntax after replacement. Full database connection URI matches and unterminated private-key blocks are conservatively masked in full.

The manual comparison shows the current original input and the output in text controls. Copy output requires a click. A scan never reads or replaces clipboard contents automatically. The extension has no prompt submission feature.
