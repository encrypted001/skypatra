# Deployment guide

## Environments

| Environment              | Configuration                                                                                                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Development              | Node 24 and Python 3.14.11. Bind the local API on 127.0.0.1. Vite's development server is for UI development. Load the separately built unpacked extension for browser APIs.                  |
| Automated testing        | Set `SKYPATRA_ENV=test`. Run ASGI tests and browser fixtures in disposable profiles. Fixture permissions are injected into temporary copies.                                                  |
| Staging and private beta | Use local fixtures by default. Any approved hosted staging service uses `SKYPATRA_ENV=staging`, its own origin and signing key, and synthetic data. Use a disposable browser profile.         |
| Production               | Use the validated source revision, the root Blueprint, `SKYPATRA_ENV=production` and the approved exact extension origins. An optional endpoint is configured by the user after installation. |

Follow [backend setup](backend/README.md) for local commands. Set `SKYPATRA_EXTENSION_ORIGIN` in the service dashboard when the browser sends Origin. Enter comma-separated exact `chrome-extension://` or `moz-extension://` origins. An empty value leaves public originless GET requests available. The example file is reference material. Export variables in the process environment.

## Approval and deployment

1. Match the source revision, checksums and evidence against the [release checklist](RELEASE_CHECKLIST.md). Record explicit owner approval to create or update a public Render service.
2. In the intended Render workspace, reuse the existing service if one has been approved. Otherwise link the approved Git revision as a Blueprint. Confirm a single Free Python web service rooted at `backend`, with automatic deploys off and no disk or database. An initial Blueprint apply can launch the service.
3. Confirm Python 3.14.11, the pinned requirements and `pip check`. Render supplies `PORT`. The checked-in command binds all interfaces, caps concurrency, ignores proxy identity headers and disables access logging. [Python release](https://www.python.org/downloads/release/python-31411/)
4. Confirm HTTPS and HTTP redirection at Render's edge, `GET /health`, `GET /api/v1/status`, and `GET /api/v1/rules/version`. Verify the extension's permitted origin from a desktop beta profile. Where a signed artifact is approved, compare its key out of band and verify the dashboard's timestamp, expiry and entry count.
5. Observe one organic idle-to-active transition and record spin-up time and recovery. Keep monitoring passive and follow the [recovery guide](DISASTER_RECOVERY_GUIDE.md) if validation fails.

Render documents roughly one minute to wake after 15 minutes idle, 750 Free instance hours per workspace per calendar month, one instance, an ephemeral filesystem and limits on build and outbound usage. Free is suitable here as an optional preview service. Confirm the workspace's included usage before any apply. A higher-traffic service may require paid compute, bandwidth and monitoring. This phase incurred ₹0 additional infrastructure cost. [Render Free limits](https://render.com/docs/free) · [Python runtime](https://render.com/docs/python-version) · [Blueprint fields](https://render.com/docs/blueprint-spec)

GitHub-hosted Linux verification uses the repository plan's included minutes and artifact storage for private repositories. Check usage and the workspace spending configuration before enabling frequent CI runs. Keep rollback copies in approved existing storage. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

## Monitoring

Use Render readiness and Dashboard CPU, memory, and available request-volume, latency and status metrics. Inspect aggregate trends and fixed-text handler warnings or errors. Avoid logging headers, request bodies, URLs, signing material or extension data. Render's ingress data is governed separately by the platform. In the extension, use the timestamped last successful **Save and check** result, Website intelligence freshness and update status, optional generic notifications and the user-triggered Diagnostics self-test. During a reported incident, a tester can inspect service-worker status through the extension manager in a disposable profile and share a sanitized symptom. These are operator and tester checks. No recurring synthetic traffic is required. [Render metrics](https://render.com/docs/service-metrics) · [Health checks](https://render.com/docs/health-checks)
