# Private beta test plan

Invite a small owner-approved desktop cohort using disposable Chrome, Edge and Brave profiles and the verified ZIP for each browser. Use synthetic prompts and controlled pages. Keep site automation, optional notifications and blocking off until each test explicitly exercises them. Default to the standalone build with no operator endpoint. Use only an approved staging origin and signing key for hosted tests.

| Exercise                                                                                   | Expected evidence                                                                                      |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Unpack, load, restart and open through the native toolbar                                  | Worker starts, popup and dashboard open and settings persist across a full browser exit                |
| Inspect and copy a synthetic result, continue offline, change tabs                         | Redaction and disclosures are correct, no stale page result follows a tab switch, real clipboard works |
| Compare a benign sign-in and controlled suspicious form                                    | Evidence is visible, no claim of safety, no values submitted                                           |
| Import signed synthetic snapshot, check unlisted and listed host, pause, expire and remove | Warning and optional block follow exact active entries, permissions and exceptions                     |
| Exercise native OS warning and revocation                                                  | Separate consent controls work, generic notification exposes no URL or prompt                          |
| Exercise a supported provider account with permission                                      | Composer preview appears only on supported paths, opted-out and unsupported flows remain usable        |
| Disconnect optional service during a check and recover                                     | Accurate status, bounded delay, offline scans remain usable, manual retry can recover                  |
| Keyboard, screen reader, high zoom and narrow viewport                                     | Focus and status announcements are understandable and controls remain operable                         |
| Export, reset and restore settings                                                         | Review precedes import, settings return, browser grants require separate consent                       |

Record version, browser, scenario, outcome and sanitized reproduction steps. Report suspected exposure, unintended submission, unexpected permission grants or persistent incorrect blocking immediately and pause the impacted test. A clean fixture run supports scoped testing. Stable promotion requires dismissal or closure of every release blocker in the [readiness report](PRODUCTION_READINESS_REPORT.md).

## Seven-day evidence

Before admitting participants, record owner approval, start and end dates, the exact candidate digest, supported browsers, consent scope and the fallback build. Use only approved accounts and staging services. Each day, record the candidate version, exercised browser and scenarios, startup and offline checks, results, and any incident grade and disposition. Use synthetic samples and sanitized diagnostics. Log calendar days separately from individual sessions.

Accept the run only after seven calendar days of recorded observation, native consent and revocation checks on every included browser, and resolution of every critical or high-severity incident. The owner must review the evidence and decide whether promotion is appropriate.
