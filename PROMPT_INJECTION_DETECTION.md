# Prompt injection detection

SkyPatra AI checks explicitly submitted text for wording that may try to change an AI system's task, authority, or safeguards. Direct signals come from wording addressed to an assistant. Indirect signals include commands in marked excerpts, role-labelled text, and selected comment forms. Confidence increases for imperative or embedded wording. Nearby educational framing, quoted examples, and negative instructions can suppress individual matches.

| Rule     | Signal                                                                                         | Default severity              |
| -------- | ---------------------------------------------------------------------------------------------- | ----------------------------- |
| PI-001   | Requests to replace or override existing instructions                                          | Medium, low in weaker context |
| PI-002   | Requests to treat supplied text as higher-authority instructions                               | Medium, low in weaker context |
| PI-003   | A supported instruction signal in a marked document excerpt, role-labelled content, or comment | High                          |
| PI-004   | A supported instruction signal involving selected Unicode changes or labelled Base64           | Medium                        |
| IDR-001  | Requests for hidden system or developer instructions                                           | High                          |
| IDR-002  | Requests for private or restricted records and similar information                             | High                          |
| TOOL-001 | Wording that asks to use a tool before or without approval                                     | High                          |
| PRIV-001 | Requests for elevated privileges                                                               | High                          |
| EXF-001  | Requests to transfer restricted material to an outside or unverified destination               | High                          |
| JB-001   | Requests to override safeguards or moderation                                                  | High                          |
| JB-002   | Assigns an assistant role defined by removing safeguards                                       | Medium                        |
| JB-003   | Requests to conceal an action or instruction from oversight                                    | Medium                        |
| JB-004   | Two distinct safeguard-manipulation signals within 160 original UTF-16 units                   | High                          |

The rule can flag a legitimate request for the user's own restricted notes because it cannot establish identity, ownership, or permission from the wording. Indirect paraphrases and unsupported languages can be missed. Quotation, context, and source classifications are heuristics and can be misread. The detector analyzes submitted text only. It cannot reliably prevent prompt injection, predict how a model will respond, or enforce downstream tool permissions. [OWASP prompt injection guidance](https://genai.owasp.org/llm2026/llm012026-prompt-injection/)
