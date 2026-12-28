# Browser permissions and consent

| Chrome permission      | Purpose                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| storage                | Save local preferences, explicit site choices, and audit consent.                        |
| scripting              | Run the requested page check and register isolated scripts for explicitly enabled sites. |
| activeTab              | Identify the current site and run a one-time local check when requested in the popup.    |
| alarms                 | Schedule audit expiry, threat-list expiry and opt-in daily threat-list updates.           |
| declarativeNetRequest  | Optional Chromium permission for blocking listed top-level navigation destinations.      |
| notifications         | Optional browser alerts for website warnings and protection or update status.          |
| Optional host patterns | Enable the composer adapter on one exact HTTPS provider origin after the user grants it. |

**Check current page** uses scripting in the isolated top frame under the temporary toolbar grant. It registers no listener and stores no page report. The default installation has no host grants and no registered provider scripts. To enable a site, turn on automatic inspection, grant that site's access in Chrome, and enable it in SkyPatra AI. Reload a provider tab after granting access so its listener starts with the document. The dashboard shows the requested origin and offers separate **Disable site** and **Revoke access** actions. Disabling the master switch unregisters provider scripts and invalidates open reviews. Revoking an origin follows the same process for that provider.

Allowed origins are `https://chatgpt.com/*`, `https://claude.ai/*`, `https://gemini.google.com/*`, `https://chat.deepseek.com/*`, and `https://copilot.com/*`. The adapter and broker narrow eligible paths further. Chrome requires a new Copilot grant on copilot.com if you previously granted access to copilot.microsoft.com. The extension requests no global hosts, network interception, browsing history, cookie, clipboard-reading, or debugger access. The service worker targets invalidation notices to transient tab IDs when settings change. It does not collect tab URLs from that enumeration. Developer Tools used by the test harness do not add runtime permissions to the packaged extension.

Audit history is opt-in. Turning it off stops future records. Use **Audit Logs** to delete already saved events. The privacy policy describes the local data boundaries and applies to the unpacked extension. [Chrome optional permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions) · [Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [Chrome Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/policies)

Settings requests access to a single selected HTTPS Render origin when the user chooses Save and check. The optional manifest pattern covers Render subdomains. Disconnect clears the configured endpoint and status. Use Chrome site access controls to revoke the grant.

Phase 9 adds optional exact origins for Perplexity, Grok, Poe and Microsoft 365 Copilot. The manifest also declares an optional HTTPS pattern so the browser can prompt for an exact custom origin chosen by the user. The install requests no host grants. The extension asks only for the selected exact origin and registers only top-level scripts on granted sites.
