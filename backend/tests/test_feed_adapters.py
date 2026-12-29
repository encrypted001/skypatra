import json
from datetime import datetime, timezone
from email.utils import formatdate

import httpx
import pytest

from scripts import prepare_threat_feed
from scripts.prepare_threat_feed import normalize, prepare, select


HOSTS = {"fixture.example"}
HOSTFILE = b"# URLhaus\n127.0.0.1 fixture.example\n0.0.0.0 FIXTURE.example.\n127.0.0.1 other.example\n"
URLHAUS = b'# comment\n1,date,https://fixture.example/a,online,malware_download\n2,date,https://fixture.example/b,online,malware_download\n'
PHISHTANK = (b'phish_id,url,phish_detail_url,submission_time,verified,verification_time,online,target\n'
             b'1,https://fixture.example/login,,date,yes,date,yes,brand\n'
             b'2,https://other.example/,,date,yes,date,yes,brand\n')


def test_operator_idna_matches_browser_hostname():
    assert normalize(" FA\u00df.example\u3002 ") == "xn--fa-hia.example"
    assert normalize("FAss.example") == "fass.example"


def test_feed_deadline_never_installs_partial_cache(monkeypatch, tmp_path):
    monkeypatch.setenv("URLHAUS_AUTH_KEY", "fixture-only")
    times = iter((0, prepare_threat_feed.FETCH_TIMEOUT))
    monkeypatch.setattr(prepare_threat_feed, "monotonic", lambda: next(times))
    transport = httpx.MockTransport(lambda _: httpx.Response(200, content=HOSTFILE, headers={"Content-Type": "text/plain"}))
    with httpx.Client(transport=transport) as client:
        with pytest.raises(ValueError, match="download timed out"):
            prepare("urlhaus", HOSTS, tmp_path, client, 1000)
    assert json.loads((tmp_path / "urlhaus.json").read_text()) == {"next": 1300}


@pytest.mark.parametrize(("source", "body", "category"), [
    ("urlhaus", URLHAUS, "malware"),
    ("phishtank", PHISHTANK, "phishing"),
])
def test_reviewed_only(source, body, category):
    assert select(source, body, HOSTS) == [{"host": "fixture.example", "category": category}]
    with pytest.raises(ValueError):
        select(source, body, {"unlisted.example"})
    with pytest.raises(ValueError):
        select(source, b"<html>Unavailable</html>", HOSTS)


def test_inactive_and_unverified_rejected():
    with pytest.raises(ValueError):
        select("urlhaus", URLHAUS.replace(b"online", b"offline"), HOSTS)
    with pytest.raises(ValueError):
        select("phishtank", PHISHTANK.replace(b"yes", b"no"), HOSTS)


def test_conditional_fetch_and_backoff(tmp_path, monkeypatch):
    monkeypatch.setenv("URLHAUS_AUTH_KEY", "fixture-only")
    calls = []

    def handler(req):
        calls.append(req)
        assert req.url.host == "urlhaus-api.abuse.ch"
        assert "/fixture-only/" in req.url.path
        if len(calls) == 1:
            return httpx.Response(200, content=HOSTFILE, headers={"ETag": '"sample"', "Content-Type": "text/plain"})
        assert req.headers["if-none-match"] == '"sample"'
        if len(calls) == 2:
            return httpx.Response(304)
        return httpx.Response(429, headers={"Retry-After": "1200"})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        first = prepare("urlhaus", HOSTS, tmp_path, client, 1000)
        assert first["expires"] == 1300000
        with pytest.raises(ValueError):
            prepare("urlhaus", HOSTS, tmp_path, client, 1100)
        second = prepare("urlhaus", HOSTS, tmp_path, client, 1300)
        assert second["entries"] == first["entries"]
        for now in [1600, 1900]:
            with pytest.raises(ValueError):
                prepare("urlhaus", HOSTS, tmp_path, client, now)
        assert len(calls) == 3
        cache = (tmp_path / "urlhaus.json").read_text()
        assert "fixture-only" not in cache and "https://" not in cache
        assert json.loads(cache)["next"] == 2800


@pytest.mark.parametrize(("body", "length_delta", "error"), [
    (b"<html>error</html>\n", 0, "Invalid URLhaus host record"),
    (b"127.0.0.1 fixture.example", 12, "Content-Length mismatch"),
    (b"# empty\n", 0, "zero valid records"),
    (b"127.0.0.1 fixture.example\n0.0.0.0 bad/path\n", 0, "Invalid URLhaus hostname"),
    (b"127.0.0.1 fixture.example\n0.0.0.0", 0, "Malformed URLhaus final line"),
])
def test_invalid_hostfile_does_not_install_partial_data(monkeypatch, tmp_path, body, length_delta, error):
    monkeypatch.setenv("URLHAUS_AUTH_KEY", "fixture-only")
    transport = httpx.MockTransport(lambda _: httpx.Response(200, content=body, headers={
        "Content-Type": "text/plain", "Content-Length": str(len(body) + length_delta),
    }))
    with httpx.Client(transport=transport) as client, pytest.raises(ValueError, match=error) as failure:
        prepare("urlhaus", HOSTS, tmp_path, client, 1000)
    assert f"downloaded_bytes={len(body)}" in str(failure.value)
    assert "fixture.example" not in str(failure.value)
    assert json.loads((tmp_path / "urlhaus.json").read_text()) == {"next": 1300}


def test_private_hostfile_count_and_no_retention(monkeypatch, tmp_path):
    monkeypatch.setenv("URLHAUS_AUTH_KEY", "fixture-only")
    body = HOSTFILE.rstrip(b"\n")
    cache_path = tmp_path / "urlhaus.json"
    cache_path.write_text(json.dumps({"format": "hostfile", "etag": '"previous"',
                                     "review": prepare_threat_feed.hashlib.sha256(b"").hexdigest()}))

    def respond(request):
        assert "If-None-Match" not in request.headers
        return httpx.Response(200, content=body, headers={"Content-Type": "text/plain"})

    transport = httpx.MockTransport(respond)
    with httpx.Client(transport=transport) as client:
        prepare_threat_feed.verify_urlhaus(tmp_path, client)
    cache = json.loads((tmp_path / "urlhaus.json").read_text())
    assert cache["records"] == 3 and cache["bytes"] == cache["content_length"] == len(body)
    assert cache["final_line"] == "valid without newline"
    assert cache["entries"] == [] and "fixture.example" not in json.dumps(cache)
    assert len(list(tmp_path.iterdir())) == 1


@pytest.mark.parametrize(("chunked", "interrupted"), [(False, False), (True, False), (True, True)])
def test_unterminated_line_requires_complete_http_framing(chunked, interrupted):
    class Body(httpx.SyncByteStream):
        def __iter__(self):
            yield b"127.0.0.1 fixture."
            yield b"example"
            if interrupted:
                raise httpx.RemoteProtocolError("sensitive upstream detail")

    headers = {"Content-Type": "text/plain"}
    if chunked:
        headers["Transfer-Encoding"] = "chunked"
    response = httpx.Response(200, stream=Body(), headers=headers)
    if chunked and not interrupted:
        entries, records, size, ending, length = prepare_threat_feed.read_hostfile(
            response, HOSTS, prepare_threat_feed.monotonic()
        )
        assert entries == [{"host": "fixture.example", "category": "malware"}]
        assert (records, size, ending, length) == (1, 25, "valid without newline", None)
    else:
        expected = "Incomplete URLhaus HTTP transfer" if interrupted else "without verified HTTP framing"
        with pytest.raises(ValueError, match=expected) as failure:
            prepare_threat_feed.read_hostfile(response, HOSTS, prepare_threat_feed.monotonic())
        assert "sensitive upstream detail" not in str(failure.value)


def test_private_check_retries_transport_once_after_cooldown(monkeypatch, tmp_path):
    monkeypatch.setenv("URLHAUS_AUTH_KEY", "fixture-only")
    clock = [1000.0]
    monkeypatch.setattr(prepare_threat_feed.time, "time", lambda: clock[0])
    monkeypatch.setattr(prepare_threat_feed.time, "sleep", lambda seconds: clock.__setitem__(0, clock[0] + seconds))
    calls = []

    def transport(request):
        calls.append(clock[0])
        if len(calls) == 1:
            raise httpx.ReadTimeout("fixture timeout", request=request)
        return httpx.Response(200, content=HOSTFILE, headers={"Content-Type": "text/plain"})

    with httpx.Client(transport=httpx.MockTransport(transport)) as client:
        prepare_threat_feed.verify_urlhaus(tmp_path, client)
    assert calls == [1000.0, 1300.0]


def test_missing_key_and_redirect(tmp_path, monkeypatch):
    monkeypatch.delenv("PHISHTANK_APP_KEY", raising=False)
    with pytest.raises(ValueError):
        prepare("phishtank", HOSTS, tmp_path, None, 1000)
    monkeypatch.setenv("PHISHTANK_APP_KEY", "fixture-only")
    def redirect(req):
        assert req.url.host == "data.phishtank.com"
        return httpx.Response(302, headers={"Location": "https://other.example/"})
    with httpx.Client(transport=httpx.MockTransport(redirect)) as client:
        with pytest.raises(ValueError):
            prepare("phishtank", HOSTS, tmp_path, client, 1000)


def test_expired_credentials_back_off_without_logging_keys(tmp_path, monkeypatch):
    monkeypatch.setenv("URLHAUS_AUTH_KEY", "fixture-only")
    calls = []
    def denied(req):
        calls.append(req)
        return httpx.Response(401)
    with httpx.Client(transport=httpx.MockTransport(denied)) as client:
        for now in [1000, 1300]:
            with pytest.raises(ValueError):
                prepare("urlhaus", HOSTS, tmp_path, client, now)
    assert len(calls) == 1
    assert "fixture-only" not in (tmp_path / "urlhaus.json").read_text()


def test_cert_freshness_and_stale_cache(tmp_path):
    headers = {"Last-Modified": formatdate(1100, usegmt=True), "ETag": '"fixture"',
               "Content-Type": "application/json"}
    count = 0

    def fetch(req):
        nonlocal count
        count += 1
        if "if-none-match" in req.headers:
            return httpx.Response(304, headers={"Last-Modified": formatdate(1400, usegmt=True)})
        return httpx.Response(200, json=[cert_row(1, "fixture.example", "1970-01-01T00:00:01Z")], headers=headers)

    with httpx.Client(transport=httpx.MockTransport(fetch)) as client:
        first = prepare("cert-pl", HOSTS, tmp_path, client, 1080)
        assert first["expires"] == 1400000
        with pytest.raises(ValueError):
            prepare("cert-pl", HOSTS, tmp_path, client, 1380)
        assert count == 2


def cert_row(register, host, inserted, deleted=None):
    return {"RegisterPositionId": register, "DomainAddress": host,
            "InsertDate": inserted, "DeleteDate": deleted}


def test_cert_json_selection_removal_relisting_and_calendar_expiry():
    now = datetime(2026, 7, 31, tzinfo=timezone.utc).timestamp()
    records = [
        cert_row(9, "withdrawn.example", "2026-07-22T10:00:00Z", "2026-07-30T02:00:00Z"),
        cert_row(6, "withdrawn.example", "2026-07-19T10:00:00Z"),
        cert_row(1, "old.example", "2026-01-30T01:00:00Z"),
        cert_row(7, "restored.example", "2026-07-22T10:00:00Z", "2026-07-25T02:00:00Z"),
        cert_row(8, "restored.example", "2026-07-25T10:00:00Z"),
        cert_row(2, "expiring.example", "2026-01-31T00:00:01Z"),
        cert_row(10, "unreviewed.example", "2026-07-25T10:00:00Z"),
    ]
    reviewed = {"withdrawn.example", "old.example", "restored.example", "expiring.example"}
    body = json.dumps(records).encode()
    result = prepare_threat_feed.cert_matches(body, reviewed, now)
    assert set(result) == {"restored.example", "expiring.example"}
    assert result["expiring.example"] == now + 1
    assert "expiring.example" not in prepare_threat_feed.cert_matches(body, reviewed, now + 1)


def test_cert_conditional_reuses_original_window_and_withdraws_removed_hosts(tmp_path):
    responses = iter((
        httpx.Response(200, json=[cert_row(1, "fixture.example", "1970-01-01T00:00:01Z")],
                       headers={"Last-Modified": formatdate(1010, usegmt=True), "ETag": '"v1"'}),
        httpx.Response(304),
        httpx.Response(200, json=[cert_row(1, "fixture.example", "1970-01-01T00:00:01Z",
                                         "1970-01-01T00:24:00Z")],
                       headers={"Last-Modified": formatdate(1600, usegmt=True), "ETag": '"v2"'}),
    ))
    requests = []

    def fetch(request):
        requests.append(request)
        return next(responses)

    with httpx.Client(transport=httpx.MockTransport(fetch)) as client:
        first = prepare("cert-pl", HOSTS, tmp_path, client, 1000)
        cached = prepare("cert-pl", HOSTS, tmp_path, client, 1300)
        assert cached["entries"] == first["entries"]
        assert cached["expires"] == first["expires"] == 1310000
        assert requests[1].headers["If-None-Match"] == '"v1"'
        withdrawn = prepare("cert-pl", HOSTS, tmp_path, client, 1600)
        assert withdrawn["entries"] == []
        assert withdrawn["expires"] == 1900000
        assert json.loads((tmp_path / "cert-pl.json").read_text())["cert_matches"] == {}
