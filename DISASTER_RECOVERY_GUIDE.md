# Disaster recovery guide

## Prepare

- Keep the previous approved source revision, browser ZIPs, SHA-256 manifest, compatibility notes and the active operator artifact in owner-controlled storage. Keep signing keys and any account credentials in separate access-controlled backup. Back up the public signer fingerprint and environment variable names separately.
- Users may export preferences under **Settings → Transfer settings**. Exports may contain configured HTTPS origins and local rule data. Keep them local or in an access-controlled location. Keep audit exports separate.
- Keep the current and prior reviewed source data and provenance record. Retain the previous stable artifacts past transient CI artifact expiry.

## Recover

| Incident                  | Recovery                                                                                                                                                                                                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expired or failed update  | Check source rights, signing key, version times and service health. Continue using the last valid unexpired snapshot or explicitly import a verified local list. The app removes eligibility for expired entries.                                                                                    |
| Bad snapshot              | Disable automatic updates and blocking while investigating. For a trusted signer, publish a newer signed empty withdrawal or a newly timestamped corrected snapshot after review. For suspected key compromise, disconnect the service and verify a replacement key out of band before reconnecting. |
| Corrupted local storage   | Reopen the extension, review ignored/empty state, then clear Website intelligence and re-import approved data. Restore user settings through the normal import flow. Re-grant permissions only where needed. Audit data recovery is limited to separate user-controlled exports.                     |
| Failed backend deployment | Record the deployment and symptom. After owner authorization, roll back to the preserved Render deploy or rebuild the prior revision using reviewed environment values and artifacts. Verify health and offline extension behavior, then exact-origin access and signed freshness.                   |
| Bad extension release     | Freeze promotion and compare candidate checksums. Reinstall a verified previous unpacked ZIP into a clean controlled profile and import settings if compatible. For a future Store incident, prepare a corrected higher version through the normal approval process.                                 |

During an incident, record time, affected versions, severity, bounded diagnostics and recovery evidence. Preserve only sanitized samples. Notify the release owner through the approved channel and record the approval before resuming. [Render rollback guide](https://render.com/docs/rollbacks)
