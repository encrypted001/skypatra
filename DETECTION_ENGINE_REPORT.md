# Website detection and scoring

The website engine is separate from prompt inspection. Scores add distinct evidence weights once and cap the result at 100. Bands are Low 0–20, Moderate 21–40, Suspicious 41–60, High 61–80 and Critical 81–100. The popup identifies limited evidence, multiple indicators or an exact list match. These labels express evidence strength rather than calibrated probability.

| Evidence | Points |
| --- | ---: |
| HTTP, encoded hostname or user information, unusual host, suspicious path encoding | 15, 12, 10, 12 |
| Brand mismatch, spelling variant, selected Unicode lookalike | 33, 32, 38 |
| External redirect hint, link mismatch, hidden external link | 18, 23, 8 |
| Suspicious login, external sensitive form, cleartext or GET submission | 20, 16, 28 |
| Suspicious script source, executable link, urgency, cryptocurrency solicitation | 18, 24, 24, 33 |
| Active exact-host reputation match | 90 |

Seven brand families use expected domain suffixes, one-edit spelling checks and selected single-character substitutions. The isolated scanner checks at most 3,000 elements and text nodes and roughly 8,192 UTF-16 units of text. It skips editable controls and script bodies. The scanner detects redirect parameters and meta refresh targets. It cannot see all JavaScript redirections, encrypted payloads, shadow trees, frames or QR destinations. Download detection covers link destinations before a click. It does not inspect downloaded files or observe the download manager.

The default warning threshold is 41 with two weighted signals. List matches independently trigger warnings. The score can be elevated without a warning. A trusted domain discounts hostname signals while retaining connection, form, script and reputation evidence. Only explicit list-based blocking can stop a navigation.

The [benchmark](BENCHMARK_RESULTS.md) measures URL triage at the moderate band. The [false-positive report](FALSE_POSITIVE_REPORT.md) describes its limitations. No score establishes website safety.
