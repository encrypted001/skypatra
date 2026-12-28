# Threat classification

The combined local report covers prompt injection, jailbreak indicators, information disclosure, suspicious tool instructions, unauthorized privilege requests, potential data exfiltration, sensitive data exposure, and credential exposure. Financial and personal findings are sensitive-data exposure, as are network addresses. Detected authentication material is credential exposure.

- **Low** applies to narrow data matches and instruction changes with weaker context.
- **Medium** applies to recognizable authority manipulation, concealed actions, and supported obfuscation signals.
- **High** applies to clearer requests for privileged access, private data, safeguard overrides, or unapproved tool use or transfers. High data matches include many credential and financial candidates.
- **Critical** is available for supported severe exposure. The existing data assessment can produce it when strong identity and financial matches occur near each other.

Overall risk is the highest rating after data combination and instruction assessment. A clean scan reports no matches. Each displayed instruction finding carries its threat category, rule ID, original span, severity, confidence, static evidence summary, explanation of potential impact, recommended action, and manual-review flag. Confidence is an ordinal label for wording and context. It has no statistical probability interpretation. Policy action determines copy handling and does not lower the reported severity.

An opt-in audit entry stores overall risk and one representative finding, selected by highest severity, then stronger local action. The entry has no evidence or source position. The representative finding's severity can differ from the overall risk when several data findings raise that risk.
