# Website intelligence architecture

The isolated page scanner returns bounded evidence identifiers. The popup combines them with URL signals and exact hostname reputation. It renders a local warning when the score meets the selected threshold and at least two weighted indicators contribute. A list match always remains visible. The browser worker also checks navigation URLs exposed by existing access and can show a title or badge warning. It requests no history or global tab-reading permission.

## List format

Import UTF-8 JSON through Website intelligence. This fictional example illustrates the schema. Replace both timestamps with current Unix milliseconds and a future expiration within seven days of publication.

```json
{
  "version": 1,
  "updated": 1760000000000,
  "expires": 1760086400000,
  "entries": [{"host": "fixture.example", "category": "phishing"}]
}
```

The client accepts up to 64 KiB and 500 entries classified as phishing, malware or scam. Hostnames use URL canonicalization, lower-case ASCII and IDNA labels. A trailing dot is removed. Credentials, paths, query parameters, wildcards and conflicting categories are rejected. Identical entries collapse. The service expects ASCII hostnames. Only a newer, unexpired snapshot is accepted.

The worker serializes website operations separately from prompt checks. IndexedDB stores a single transaction containing current and previous snapshots, source, receipt time, settings and up to 50 sanitized events. A damaged snapshot can fall back to the prior validated copy with protection settings reset. Browser rules are changed atomically in a separate API operation. A failed storage commit triggers a compensating rule update. Startup and alarms reconcile rules. A browser crash between operations or a delayed expiry alarm can temporarily leave rules out of sync.

## Signed updates and protection

The configured Render origin serves `GET /api/v1/threats` from `backend/threats.signed.json`. The client requires a separately verified P-256 public key saved for that exact origin. The envelope contains the original JSON text in `data`, a hex SHA-256 checksum in `digest` and a hex IEEE P1363 ECDSA signature in `signature`. The signed text is capped at 32 KiB and the envelope at 64 KiB. A signed list can contain zero entries to withdraw all published hosts.

The client checks the exact grant, HTTPS origin, response format and size. It rejects redirects and bounds requests with an 85-second overall wake budget. Requests omit credentials and referrers. An explicit manual update has a one-hour cooldown. Automatic updates start off and run daily when enabled. Changing the service or key, or revoking the service grant, clears remote trust and falls back to an available local import. On upgrade, unsigned remote snapshots are retired and automatic updates require a signing key. Failed updates preserve the last valid snapshot, and expired entries stop contributing to lookups.

On Chromium, optional declarativeNetRequest permission enables exact-host HTTP and HTTPS main-frame blocking. This uses a maximum of 500 dynamic rules. A trusted hostname excludes that host from blocking and discounts hostname evidence. A 15-minute pause suspends blocking. List matches remain visible. The browser can show a per-tab action count through its badge. No global count or navigation log is retained. [Browser rule API](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)

Signatures authenticate the operator. Independently review entries before enabling blocking. The backend serves a fixed local file and receives no inspected URL, prompt or page content.

### Publish an operator snapshot

Use a dedicated P-256 private key in PEM format stored outside the repository. Prepare a reviewed list using the format above and sign it offline.

```sh
node --import tsx scripts/sign-threat-snapshot.ts reviewed-list.json /path/to/private-key.pem threats.signed.json
```

The command writes a new file and prints the public key. On the existing native Python Render service, install only the approved public envelope as the `threats.signed.json` secret file. Render places it in the service root on deployment. The backend serves it from `/api/v1/reputation` and the legacy `/api/v1/threats` alias. The service checks the envelope digest and time window, including on cache hits. Clients verify the operator signature. Verify the printed public key through a trusted channel, then save it under **Website intelligence** and select **Update now**. For a key rotation, distribute the replacement public key through the same channel and save it before applying the new snapshot. [Render secret files](https://render.com/docs/configure-environment-variables#secret-files)

Keep CERT Polska imports advisory until the operating design honors the upstream refresh and withdrawal guidance. A five-minute snapshot cannot provide continuous coverage through the extension's daily automatic refresh or one-hour manual cooldown. If the source times out or an envelope expires, users still have local page inspection and any current authorized local list. Missing or stale hosted envelopes return 404.

On Render, the operator can also set `SKYPATRA_REPUTATION_ENVELOPE` to the signed JSON envelope and apply it on the next deploy. An installed `threats.signed.json` file takes precedence, including when the file is expired or invalid. The environment setting carries public signed bytes only. Keep the signing key local. Updating a Render environment setting requires a deploy to take effect, so this path is suitable for a controlled delivery check and does not provide a five-minute publication schedule. [Render environment configuration](https://render.com/docs/configure-environment-variables)
