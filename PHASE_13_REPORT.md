# Phase 13 · Signed threat updates and independent evaluation

Skypatra.ai 0.13.0 is available as an unpacked build and as five unsigned browser archives for controlled verification. Public release remains pending.

## Delivered

- Render threat updates require a P-256 signature from a public key confirmed with the operator and saved for that exact service origin. The offline signing command creates the artifact served by the backend. A newer, signed empty snapshot can withdraw a list. [Operator instructions](THREAT_INTELLIGENCE_ARCHITECTURE.md)
- Upgrades retire unsigned remote snapshots and can recover a local import. Removing a signing key or service access disables remote updates and discards snapshots from that service. Expiration triggers reconciliation of navigation rules.
- Browser notifications are optional and omit site addresses and inspected text. Website warnings and protection or update notices have separate settings. [Permissions](PERMISSIONS.md) · [Privacy policy](docs/PRIVACY_POLICY.md)

## Detection evaluation

The unmodified URL rules ran offline against all 235,795 labeled rows in the PhiUSIIL Phishing URL dataset by Arvind Prasad and Shalini Chandra, licensed CC BY 4.0. The test uses the default threshold of 41 and requires at least two weighted indicators. All inputs are URL strings. The run used no webpage contents, reputation feed or network requests to listed sites. [UCI dataset and license](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset)

| Subset             | Phishing rows warned | Phishing rows missed | Legitimate rows warned | Legitimate rows without warning |
| ------------------ | -------------------: | -------------------: | ---------------------: | ------------------------------: |
| All HTTP and HTTPS |                  188 |              100,757 |                      0 |                         134,850 |
| HTTPS only         |                    0 |               49,196 |                      0 |                         134,850 |

URL-only recall was 0.19% in this corpus. The public dataset has a scheme imbalance, with all labeled legitimate rows using HTTPS. The HTTPS subset missed every labeled phishing row. These figures characterize the URL-only warning path on this dataset. The combined page check and signed-list matching are separate capabilities.

Controlled page checks used five languages. In each one a benign sign-in was quiet and a credential form posting to another origin over HTTP triggered a warning. A mismatched link combined with account-pressure text warned in English. The same scenario stayed below the warning threshold in Spanish, French, Hindi and Japanese.

For reproduction, read the `URL` and `label` columns of the official CSV and stream JSON lines such as `{"url":"https://fixture.example/","label":"1"}` into `node --import tsx scripts/site-corpus.ts`. The downloaded ZIP had SHA-256 `0a639fd03aea6308c5b1c10c92aa23c2ce1505447a9137271865cd0badc9a59a`. The evaluator prints aggregate counts only.

## Verification and release status

- TypeScript and targeted ESLint passed. Vitest passed 187 tests and Pytest passed 10. Tests covered signed, unsigned, altered, wrong-key and replayed snapshots and migration from unsigned remote data.
- Four Chromium scenarios and the Microsoft Edge page-check scenario passed. These exercised signed refresh, signing-key removal and block expiry. The headless tests seed permissions in disposable manifests. Native Chromium prompts and revocation still need manual verification.
- Firefox 162.0.2 imported a local list in the final packaged build. Firefox cannot grant navigation blocking as an optional permission, so the package omits the permission and the dashboard omits its control. [Mozilla permission tracking](https://bugzilla.mozilla.org/show_bug.cgi?id=1827855)
- A two-minute offline Chromium run sampled popup reloads every 30 seconds. The popup became usable in 135–488 ms, with sampled shared-renderer heap of 11.0–14.8 MB. All five samples completed.
- The Chrome, Edge, Brave, Firefox and Opera archives passed manifest, ZIP integrity and SHA-256 verification. [Archive checksums](releases/SHA256SUMS-0.13.0.txt) · [Installation](docs/BUILD_GUIDE.md)

The beta starts with an empty threat database. A live feed still needs confirmed redistribution rights and independent validation of hostname-level entries. Live provider layouts, native notification delivery and browser prompts, and production service synchronization remain open. Public publication also needs finalized privacy disclosures and store review. [Feed review](THREAT_FEED_SOURCES.md)
