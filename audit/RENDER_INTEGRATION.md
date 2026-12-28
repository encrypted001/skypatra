# SkyPatra AI Render integration audit

28 December 2026 · Local source for 0.14.0 · Read-only Render inspection

**NO-GO for public deployment.** The local service is ready for an approved preview. The connected workspace has no verified SkyPatra metadata deployment. The extension's optional service defaults to unset.

## Deployment evidence

The SkyPatra-only Blueprint now proposes `skypatra-ai-metadata`. This is a local configuration change. The inventory and probes below are historical mismatch evidence. AI Sentinel infrastructure and repositories are excluded from SkyPatra deployment, synchronization and testing.

The previous Blueprint name was `aegrix-ai-metadata`. The connected workspace lists five services. None is an approved SkyPatra target. The live API mismatch was traced to an unrelated AI Sentinel deployment from `encrypted001/ai-cybersecurity-extension` on `development/privacy-platform`, commit `de3831490450d25abe23f093d7239a7f475e7556`. It uses the repository root, Docker context `.`, `./Dockerfile`, the image's default command and no configured health path. The deployment history identifies the AI Sentinel website. The service has no SkyPatra Python build or start command. A separate approved SkyPatra repository and target are required.

| Probe on ai-cybersecurity-extension.onrender.com | Observed |
| --- | --- |
| HTTP GET /health | 301 redirect to HTTPS |
| HTTPS GET /health | Certificate verification passed. HTTP 200 with status ok and version 0.1.0 |
| HTTPS GET /api/v1/status | HTTP 200 with backend, orchestrator and modules fields |
| HTTPS GET /api/v1/rules/version | HTTP 404 |

SkyPatra expects a strict health object with only `status`, a metadata-only status object and a rules version. The existing service fails all three contract checks. Keep its URL out of SkyPatra settings. No service, Blueprint, billing settings or deployment was changed.

## Local implementation

| Check | Evidence |
| --- | --- |
| FastAPI and health | Local Uvicorn returned 200 and `{"status":"ok"}` on /health. The API exposes public metadata only. |
| Blueprint | The root YAML passed the published JSON schema. It selects one Free web service rooted at backend, installs pinned requirements, runs pip check, binds Render's PORT and disables automatic deployments. |
| Runtime | The startup command ran with only the bind address changed to loopback. Local Python 3.14.11 passed the backend tests and runtime checks. The hosted build still requires confirmation. |
| Metadata | Local status returned service aegrix-ai, name Skypatra.ai, version 0.14.0 and mode metadata-only. Rules version was 5.0.0. |
| Extension connection | The dashboard requests an optional host grant for an exact HTTPS onrender.com origin. The worker uses fixed GET paths, omits credentials and referrers, rejects redirects and bounds response sizes. |
| CORS | An exact Chromium origin passed GET and preflight. An unrelated origin and null were denied. An empty allowlist denies requests carrying Origin. Originless GETs remain public. |
| Rate limiting | 60 requests per peer per 60 seconds, 429 with Retry-After, 4,096 peer windows and a health exemption. One worker holds the counters in memory. |
| Security | API docs are disabled. Requests with bodies or queries are rejected. Header, path, handler and concurrency limits apply. Responses use no-store, nosniff and restrictive CSP. Access logging is disabled in Uvicorn. |
| Threat intelligence | Optional signed reputation, threats and rules routes returned 404 because both files are absent. Local fixtures exercise signing, rotation and withdrawal. The extension verifies the configured public key before installation. |
| Cold start | Health is checked first. The client handles startup HTML and transient gateway errors, with an 85-second overall budget, 20-second wake attempts and backoff capped at eight seconds. A simulated one-minute wake succeeded. |
| Offline inspection | Local inspection, redaction and composer protection run with bundled rules. A failed connection leaves the local engine available. |
| Local website protection | Signed downloads run outside the local processing queue. The worker rechecks the active configuration, permission and attempt before committing. Existing lists remain subject to expiry. |

**Completion is 75%** using 12 local checks above and four equally weighted outstanding hosted checks. This measures integration work, not deployment availability.

1. Confirm the approved source revision and successful Free build using Python 3.14.11.
2. Verify the actual SkyPatra HTTPS origin, redirect, API contract, browser grant and CORS.
3. Observe a real idle wake and verify recovery from a hosted outage.
4. Verify an approved signed threat snapshot from the operator through the extension.

The rate limiter ignores proxy headers. Behind Render, clients may share a proxy address and quota. It is a best-effort service limit. Test contention before relying on it for production. Keep signing secrets outside the service. Host ingress logs are outside the application's control.

## Environment and cost

| Variable | Setting |
| --- | --- |
| PYTHON_VERSION | 3.14.11 in the Blueprint |
| SKYPATRA_ENV | production in the Blueprint. Use staging for an approved preview. |
| PORT | Provided by Render. The startup command reads it directly. |
| RENDER | Provided by Render. The application checks for staging or production when true. |
| SKYPATRA_EXTENSION_ORIGIN | Set exact comma-separated extension origins if clients send Origin. Use chrome-extension:// followed by the 32-character ID or moz-extension:// followed by the profile UUID. Maximum 32 entries. |

The audit incurred **₹0** in new hosting charges. Free compute costs $0 within the shared allowance. Existing account charges and remaining quotas were not verified. Render provides 750 Free instance hours per workspace per month. Free services sleep after 15 minutes idle and can take about a minute to wake. Build minutes and outbound bandwidth have separate limits. The filesystem is ephemeral. Render recommends Free for preview use. [Free limits](https://render.com/docs/free)

## Deployment after explicit approval

1. Confirm the owner, intended workspace, source repository, branch and reviewed commit. Check existing services and Blueprints again. Reuse an approved matching service. If none exists, obtain approval for one new service before applying the Blueprint. An initial apply can publish it immediately.
2. Check available usage and spending limits. Review the single Free Python service, backend root, /health path and disabled automatic deploys. Set the environment above. Confirm the build log and pip check. [Blueprint reference](https://render.com/docs/blueprint-spec) · [Python versions](https://render.com/docs/python-version)
3. Verify HTTPS, HTTP redirection, health, status and rules version on the assigned origin. Test allowed and denied origins. Observe a real idle wake. [Render HTTPS](https://render.com/docs/web-services)
4. Rebuild the extension from the reviewed source. In Setup, enter only the approved HTTPS origin, grant access and choose **Save and check**. Confirm the displayed ruleset. Retained release archives predate these fixes.
5. For optional intelligence, obtain approved data rights, a trusted signer and the public key through a separate channel. Package the signed files under backend with the reviewed revision. Verify signature, timestamp, expiry and withdrawal before enabling automatic updates. [Signing instructions](../THREAT_INTELLIGENCE_ARCHITECTURE.md)
6. Test offline operation and remove the optional endpoint if verification fails. Recheck the four outstanding items before reconsidering public deployment.
