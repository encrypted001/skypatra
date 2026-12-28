# Privacy architecture

Skypatra.ai runs locally without an account. Inspection text and replacement previews live in memory. Clear the inspector or leave its view to discard manual input. The browser integration holds temporary snapshots for review, duplicate suppression and one-time approval. It invalidates approvals on edits, navigation or configuration changes and expires cached snapshots after 30 seconds. The provider controls its own editor and network activity.

History starts disabled. When enabled, IndexedDB stores validated summaries with timestamps, numeric counts, rule identifiers, categories, scores, timing, provider identifiers and confirmed outcomes. Raw prompts, matches, previews and page URLs are excluded. A short-lived, document-bound receipt links a trusted cancellation or confirmed editor change to an existing event. Older intercepted events lack explicit cancellation evidence and are excluded from that count.

Settings offers the most recent 200 inspections or a 1, 7, 30 or 90 day window with the same cap. Expired entries are removed on history reads, writes and retention changes. A Chrome alarm also checks expiry hourly while time-based retention is selected. Disabling logging stops new records. Privacy Center supports local JSON export and deletion of saved summaries. Chrome local storage contains preferences and optional user-imported public rule data. Keep confidential content out of custom indicators and rule files.

The MV3 manifest uses storage for preferences, scripting for selected site adapters, activeTab for popup status and the on-demand page check, and alarms for history expiry. Provider origins and the Render origin are optional. Access is checked before each website scan. The extension uses transient tab IDs to invalidate site configuration. It requests no browsing history permission. Disable a provider or revoke its grant from AI Providers.

The popup's page check runs once in the isolated top frame. It analyzes bounded page text and destination attributes in memory. It returns only local warning identifiers and a coverage flag. The popup clears results on tab or navigation changes. Optional website history and manual feedback retain scores and evidence IDs without URLs.

The optional metadata service is contacted after an explicit check or an opted-in daily list update with a site grant. HTTPS requests omit cookies and referrers, reject redirects and limit response size. The metadata check requests health, status and ruleset version. A separate signed-rule check requests a public artifact. The service receives normal network metadata such as the peer address. Its per-process rate limiter retains address digests in memory for short windows. The extension sends no inspection data. Render infrastructure may have independent request logs.

The browser suite verifies offline use and sanitized storage with synthetic inputs. A Chrome Web Store privacy review and a live deployment review are still outstanding.
