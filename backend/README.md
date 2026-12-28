# Optional SkyPatra AI metadata service

The service exposes three public metadata routes, an optional signed rules artifact and an optional operator-managed threat list. The extension works independently and starts with no configured backend URL. Invalid or wildcard origins fail startup. The service accepts up to 32 configured origin entries, limits request body checks to three seconds and sets a five-second handler deadline.

The fixed `GET /api/v1/reputation` and legacy `GET /api/v1/threats` routes serve the same optional `backend/threats.signed.json` file. The extension verifies it against the operator key configured for that service. Both routes return 404 without a valid envelope. Browser URLs stay local. See the [snapshot format and signing instructions](../THREAT_INTELLIGENCE_ARCHITECTURE.md).

| Route                       | Response                                                          |
| --------------------------- | ----------------------------------------------------------------- |
| `GET /health`               | Basic health status                                               |
| `GET /api/v1/status`        | Service name, release version, and metadata-only mode             |
| `GET /api/v1/rules/version` | Version of rules bundled with the corresponding extension release |

All responses are static. The application has no inspection or upload endpoint. It rejects query strings and declared request bodies without reading or echoing them, and disables Uvicorn's access logger. Only send metadata requests without confidential material. Ingress logs are controlled by the host.

## Local setup

Use Python 3.14 in the optional developer environment. From the project root on Windows PowerShell:

```powershell
py -3.14 -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider backend/tests
.venv\Scripts\python.exe -m pip_audit --no-deps -r backend/requirements.txt
.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

On macOS or Linux, use `python3.14 -m venv .venv` and `.venv/bin/python` for the remaining commands. Check the running server with `curl http://127.0.0.1:8000/health`.

## Render Free configuration

If the browser includes an Origin header, set `SKYPATRA_EXTENSION_ORIGIN` to the exact extension origins you want to accept, separated by commas. Chromium uses `chrome-extension://<extension-id>`. Firefox uses its profile's `moz-extension://<uuid>` origin. HTTP requests without an Origin header can still read the public metadata routes.

The root Blueprint pins Python 3.14.11 and selects one Free web service rooted at `backend`. The build installs pinned runtime dependencies and runs `pip check`. The start command binds the `PORT` supplied by Render and caps concurrent connections. Auto-deploy is off. See the [deployment guide](../DEPLOYMENT_GUIDE.md) for configuration, approval and verification.
