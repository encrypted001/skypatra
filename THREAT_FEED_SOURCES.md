# Threat feed review

## CERT Polska JSON operator integration

The operator adapter downloads the official v2 JSON list over HTTPS. The JSON feed includes withdrawn records. The adapter normalizes hostnames, selects the newest registration for each reviewed exact host, excludes entries with a removal date, and expires records after six calendar months. A newer registration can restore a host. A fresh snapshot replaces the previous selection, including when all reviewed entries disappear. [CERT Polska API specification](https://hole.cert.pl/schema/certpl_lista_ostrzezen_api_v2.pdf)

The local cache keeps the ETag, verified source timestamp and only the reviewed matches with their expiry times. A conditional response cannot extend the timestamp of cached content. The adapter rejects stale responses, and signed data expires by the earlier of the five-minute source window and the first matched entry's expiry. The public endpoint stops serving an expired envelope.

CERT Polska's published policy permits use of the Warning List, including commercial use, without a warranty. Attribution is optional and may not suggest endorsement. CERT Polska recommends five-minute updates, prompt withdrawal of removed entries, and subdomain coverage for blocking. SkyPatra's reviewed exact-host workflow is advisory while its publication cadence and blocking policy are under review. [Published policy and operator guidance](https://cert.pl/en/warning-list/#data-usage-policy)

The private Windows operator directory is `%LOCALAPPDATA%\SecurityFeedOperator`. Place a reviewed hostname list there before preparing a nonempty snapshot. For the authorized empty verification, use `cert-pl - <operator-directory> --approved --withdraw` as the feed tool arguments. The resulting empty candidate confirms access and freshness without selecting or publishing source rows. Keep the P-256 private key in the operator directory. Only the signed envelope is supplied to Render.

## Operator adapters reviewed on 28 December 2026

The operator tool prepares an unsigned candidate from a private list of 1–500 reviewed exact hostnames. It stores only matching entries, a review fingerprint, a bounded ETag and cooldown state. It rejects redirects and oversized downloads, honors Retry-After and never sends user browsing history. Run only one writer per private directory. A failed refresh leaves the installed snapshot available until expiry. An empty result requires an explicit signed withdrawal.

- **URLhaus** requires a private Auth-Key. Community access is subject to fair use. Commercial eligibility and public redistribution of the selected data require confirmation. The adapter checks online malware download records. [API](https://urlhaus.abuse.ch/api/) · [Terms](https://abuse.ch/terms-of-use/)
- **PhishTank** requires an application key for this adapter. It accepts verified online CSV records. Current terms direct users to Cisco. Public distribution of a derived list requires confirmation. [Developer documentation](https://www.phishtank.org/developer_info.php) · [Terms](https://phishtank.org/terms.php)
- **CERT Polska** permits use of its warning list for any purpose, including commercial use. Its operational guidance calls for five-minute updates, prompt withdrawal and subdomain coverage. The current exact-host, daily sync design supports private advisory review only. Keep automatic blocking disabled for this source. [Warning list and terms](https://cert.pl/en/warning-list/)
- **OpenPhish** remains disabled under its commercial use and redistribution restrictions. [Terms](https://openphish.com/terms.html)

After source approval, use `python scripts/prepare_threat_feed.py SOURCE REVIEWED_FILE PRIVATE_DIRECTORY --approved` with `urlhaus`, `phishtank` or `cert-pl`. Configure credentials only in the operator's private process environment. Inspect the resulting candidate and use the separate signing procedure. No adapter runs in the extension or Render service. The public CERT Polska response was verified in memory for availability, freshness and normalization. No host list was retained or installed. [Validation record](INTEGRATION_TEST_RESULTS.md)

The extension starts with zero threat entries. Its two supported sources are a user-selected local JSON file and a signed snapshot served by a configured Render operator. Both require the user or operator to verify provenance and rights.

| Source | Access and restrictions | Decision |
| --- | --- | --- |
| URLhaus | The community API requires an Auth-Key. The provider asks clients to space database dumps at least five minutes apart. Commercial users may need a paid plan. [Community API](https://urlhaus.abuse.ch/api/) | Excluded. A key cannot be safely embedded in an extension and commercial access is unresolved. |
| PhishTank | The FAQ describes API use and hourly limits. The terms page points to the current Cisco agreement. [FAQ](https://www.phishtank.org/faq.php) · [Terms](https://phishtank.org/terms.php) | Pending explicit coverage for redistributing derived hostname lists through an operator service. |
| OpenPhish | The community feed refreshes every 12 hours. Commercial security use requires prior written consent. [Feed comparison](https://openphish.com/phishing_feeds.html) · [Terms](https://www.openphish.com/terms.html) | Excluded without permission. |

The review used public documentation. A live source with the required redistribution rights and independently validated hostname-level entries is pending. The CC BY 4.0 PhiUSIIL dataset was used for offline evaluation because it provides historical URL labels. It is unsuitable as a live hostname list. The extension packages no entries from the dataset. [Phase 13 evaluation](PHASE_13_REPORT.md) · [UCI PhiUSIIL data](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset)

Phase 14 rechecked public provider documentation. Feed payload availability, commercial eligibility, hostname redistribution and hosted synchronization remain unverified. The private offline test plan uses synthetic hostnames. Record the operator's source, review date, redistribution rights, freshness, rate limit, hostname precision and rollback method before enabling a live feed. The product limits stored snapshots to 500 entries and at most seven days of validity. One automatic refresh per day is optional, and the dashboard shows stale or unavailable intelligence. [Operator verification](THREAT_INTELLIGENCE_ARCHITECTURE.md)

## Detection acceptance before broader claims

These are proposed engineering gates for owner approval. Evaluate each path separately. The default score threshold is 41. A warning requires corroborating indicators or an active exact-host list match. The corpus runner evaluates this same warning decision offline and reports precision, recall and false-positive rate. Precision is undefined when there are no positive warnings.

| Path | Proposed release gate | Current evidence |
| --- | --- | --- |
| URL-only HTTPS heuristics | At least 80% recall, 95% precision and at most 1% false positives on a source-disjoint HTTPS holdout. Preserve label and scheme counts. | The frozen PhiUSIIL reproduction warned on 0 of 49,196 labeled HTTPS phishing URLs, with 0 of 134,850 benign HTTPS URLs warned. Overall recall was 0.186%. This public benchmark is now a regression baseline. Reserve a new holdout before tuning. |
| Page evidence | At least 80% recall and at most 1% false positives per advertised language on a labeled holdout. Report structural form evidence and language-dependent urgency indicators separately. | Controlled fixture coverage includes English, Spanish, French, Hindi and Japanese. It is a regression suite for evidence paths. Field performance by language is unknown. |
| Signed feed blocking | At least 99% precision on independently reviewed exact-host blocking decisions, including shared hosting and benign lookalikes. Prove signer rotation, expiration and a withdrawal before rollout. | Local snapshots can be tested with synthetic hosts. Live source rights, freshness, field precision and operational verification remain open. |

Freeze source versions and SHA-256 digests, deduplicate by registrable domain and record test-set sizes before selecting thresholds. Publish confusion counts with any future metric. Until the gates are met, describe the product as surfacing local indicators and matching entries in an optional exact-host list.
