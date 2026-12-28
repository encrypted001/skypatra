import asyncio
from hashlib import sha256
from pathlib import Path
import re
import time

from httpx import ASGITransport, AsyncClient
import pytest

from backend.main import app


async def request(method, path, **kwargs):
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://aegrix.test"
    ) as client:
        return await client.request(method, path, **kwargs)


@pytest.mark.parametrize(
    ("path", "expected"),
    [
        ("/health", {"status": "ok"}),
        (
            "/api/v1/status",
            {
                "service": "aegrix-ai",
                "name": "Skypatra.ai",
                "version": "0.14.0",
                "mode": "metadata-only",
            },
        ),
        ("/api/v1/rules/version", {"version": "5.0.0"}),
    ],
)
def test_metadata_routes(path, expected):
    response = asyncio.run(request("GET", path))
    assert response.status_code == 200
    assert response.json() == expected


def test_backend_and_bundled_rules_versions_agree():
    source = Path(__file__).parents[2] / "security" / "version.ts"
    version = re.search(r"RULESET_VERSION = ['\"]([^'\"]+)", source.read_text())
    assert version
    assert asyncio.run(request("GET", "/api/v1/rules/version")).json()["version"] == version.group(1)


def test_no_inspection_docs_or_body_endpoint():
    marker = "synthetic-only-value"
    assert asyncio.run(request("GET", "/docs")).status_code == 404
    assert asyncio.run(request("GET", "/api/v1/inspect")).status_code == 404
    assert asyncio.run(request("POST", "/health")).status_code == 405
    body = asyncio.run(request("GET", "/health", content=marker))
    query = asyncio.run(request("GET", "/health", params={"text": marker}))
    for response in (body, query):
        assert response.status_code == 400
        assert marker not in response.text


def test_origin_and_rate_limits():
    from backend.main import windows
    windows.clear()
    try:
        result = asyncio.run(request("GET", "/health", headers={"Origin": "https://example.invalid"}))
        assert result.status_code == 403
        for _ in range(60):
            assert asyncio.run(request("GET", "/api/v1/status")).status_code == 200
        assert asyncio.run(request("GET", "/api/v1/status")).status_code == 429
        assert asyncio.run(request("GET", "/health")).status_code == 200
    finally:
        windows.clear()


def test_only_exact_extension_origins_can_be_configured():
    from backend.main import configured_extension_origin, parse_origins
    firefox = "moz-extension://01234567-89ab-4cde-8fab-0123456789ab"
    chromium = "chrome-extension://" + "a" * 32
    for origin in (firefox, chromium):
        assert configured_extension_origin(origin) == origin
        assert configured_extension_origin(origin + "/") == ""
        assert configured_extension_origin(origin + ".fixture.example") == ""
    for origin in ("*", "null", "https://fixture.example", "moz-extension://*"):
        assert configured_extension_origin(origin) == ""
        with pytest.raises(ValueError, match="SKYPATRA_EXTENSION_ORIGIN"):
            parse_origins(chromium + "," + origin)
    assert parse_origins("") == []
    assert parse_origins(f" {chromium}, {firefox}, {chromium}") == [chromium, firefox]


def test_size_limits_and_security_headers():
    assert asyncio.run(request("GET", "/health", headers={"X-Test": "x" * 8193})).status_code == 431
    assert asyncio.run(request("GET", "/" + "x" * 300)).status_code == 414
    assert asyncio.run(request("GET", "/health", headers={"Content-Length": "0"}, content=b"fixture")).status_code == 400
    assert asyncio.run(request("GET", "/health", headers=[("Content-Length", "0"), ("Content-Length", "0")])).status_code == 400
    result = asyncio.run(request("GET", "/health"))
    assert result.headers["cache-control"] == "no-store"
    assert result.headers["x-content-type-options"] == "nosniff"
    denied = asyncio.run(request("GET", "/health", headers={"Origin": "null"}))
    assert denied.status_code == 403
    assert denied.headers["cache-control"] == "no-store"
    assert "frame-ancestors 'none'" in denied.headers["content-security-policy"]
    assert denied.json() == {"detail": "Origin denied."}


def test_operator_list_is_fixed_and_bounded(monkeypatch, tmp_path):
    import json
    import backend.main as service
    monkeypatch.setattr(service, "__file__", str(tmp_path / "main.py"))
    artifact = tmp_path / "threats.signed.json"
    endpoint = "/api/v1/threats"
    for raw in (b"{}", b"x" * 65537, b"[]"):
        artifact.write_bytes(raw)
        assert asyncio.run(request("GET", endpoint)).status_code == 404
    now = int(time.time() * 1000)
    monkeypatch.setattr(service.time, "time", lambda: now / 1000)
    payload = {"version": 1, "updated": now - 1, "expires": now + 1000,
               "entries": [{"host": "fixture.example", "category": "scam"}]}
    raw = json.dumps(payload).encode()
    artifact.write_bytes(raw)
    assert asyncio.run(request("GET", endpoint)).status_code == 404
    data = json.dumps(payload)
    envelope = {"data": data, "digest": sha256(data.encode()).hexdigest(), "signature": "0" * 128}
    raw = json.dumps(envelope).encode()
    artifact.write_bytes(raw)
    reply = asyncio.run(request("GET", endpoint))
    assert asyncio.run(request("GET", "/api/v1/reputation")).content == raw
    assert asyncio.run(request("GET", "/api/v1/reputation?host=fixture.example")).status_code == 400
    # A cached valid file becomes unavailable at its signed expiry.
    monkeypatch.setattr(service.time, "time", lambda: (now + 1000) / 1000)
    assert asyncio.run(request("GET", endpoint)).status_code == 404
    monkeypatch.setattr(service.time, "time", lambda: now / 1000)
    artifact.write_text(json.dumps({**envelope, "digest": "f" * 64}), encoding="utf-8")
    assert asyncio.run(request("GET", endpoint)).status_code == 404
    artifact.write_bytes(b"{}")
    assert asyncio.run(request("GET", "/api/v1/reputation")).status_code == 404
    assert reply.json() == envelope
    assert reply.content == raw
    assert asyncio.run(request("GET", endpoint + "?url=fixture.example")).status_code == 400


def test_optional_signed_rules_only_serve_bounded_envelopes(monkeypatch, tmp_path):
    import json
    import backend.main as service
    monkeypatch.setattr(service, "__file__", str(tmp_path / "main.py"))
    artifact = tmp_path / "rules.signed.json"
    endpoint = "/api/v1/rules/signed"
    assert asyncio.run(request("GET", endpoint)).status_code == 404
    data = b"x" * 65537
    artifact.write_bytes(data)
    assert asyncio.run(request("GET", endpoint)).status_code == 404
    envelope = {"data": "{}", "digest": sha256(b"{}").hexdigest(), "signature": "0" * 128}
    data = json.dumps(envelope).encode()
    artifact.write_bytes(data)
    assert asyncio.run(request("GET", endpoint)).json() == envelope
    data = json.dumps({**envelope, "script": "ignored"}).encode()
    artifact.write_bytes(data)
    assert asyncio.run(request("GET", endpoint)).status_code == 404

def test_optional_reputation_environment_withdrawal(monkeypatch, tmp_path):
    import json
    import backend.main as service
    monkeypatch.setattr(service, "__file__", str(tmp_path / "main.py"))
    now = int(time.time() * 1000)
    monkeypatch.setattr(service.time, "time", lambda: now / 1000)
    data = json.dumps({"version": 1, "updated": now - 10, "expires": now + 1000, "entries": []})
    envelope = {"data": data, "digest": sha256(data.encode()).hexdigest(), "signature": "0" * 128}
    monkeypatch.setenv("SKYPATRA_REPUTATION_ENVELOPE", json.dumps(envelope))
    for route in ("/api/v1/reputation", "/api/v1/threats"):
        assert asyncio.run(request("GET", route)).json() == envelope
    assert asyncio.run(request("GET", "/api/v1/rules/signed")).status_code == 404
    monkeypatch.setattr(service.time, "time", lambda: (now + 1000) / 1000)
    assert asyncio.run(request("GET", "/api/v1/reputation")).status_code == 404
