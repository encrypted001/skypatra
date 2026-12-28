import json

import httpx
import pytest

from scripts import prepare_threat_feed
from scripts.prepare_threat_feed import normalize, prepare, select


HOSTS = {"fixture.example"}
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
    transport = httpx.MockTransport(lambda _: httpx.Response(200, content=URLHAUS))
    with httpx.Client(transport=transport) as client:
        with pytest.raises(ValueError, match="download timed out"):
            prepare("urlhaus", HOSTS, tmp_path, client, 1000)
    assert json.loads((tmp_path / "urlhaus.json").read_text()) == {"next": 1300}


@pytest.mark.parametrize(("source", "body", "category"), [
    ("urlhaus", URLHAUS, "malware"),
    ("phishtank", PHISHTANK, "phishing"),
    ("cert-pl", b"fixture.example\nother.example\n", "phishing"),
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
            return httpx.Response(200, content=URLHAUS, headers={"ETag": '"sample"'})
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
    from email.utils import formatdate
    headers = {"Last-Modified": formatdate(900, usegmt=True), "ETag": '"fixture"'}
    def fetch(req):
        if "if-none-match" in req.headers:
            return httpx.Response(304, headers=headers)
        return httpx.Response(200, content=b"fixture.example\n", headers=headers)
    with httpx.Client(transport=httpx.MockTransport(fetch)) as client:
        first = prepare("cert-pl", HOSTS, tmp_path, client, 1000)
        assert first["expires"] == 1200000
        with pytest.raises(ValueError):
            prepare("cert-pl", HOSTS, tmp_path, client, 1300)
