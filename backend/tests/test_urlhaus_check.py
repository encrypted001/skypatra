import http.client
import io
import logging

import pytest

from backend import urlhaus_check
from scripts.prepare_threat_feed import select


@pytest.mark.parametrize(("status", "expected"), [
    (401, "denied"), (403, "denied"), (429, "rate_limited"),
    (302, "http_302"), (200, "authenticated parsed=2"),
    (0, "timeout"), (500, "http_500"),
])
def test_private_probe(monkeypatch, caplog, capsys, status, expected):
    key = "private-fixture-only"
    monkeypatch.setenv("URLHAUS_AUTH_KEY", key)
    body = (b'# header\n"1","date","https://fixture.example/a","online","malware_download"\n'
            b'2,date,https://fixture.example/b,online,malware_download\n'
            b'3,date,https://other.example/,offline,malware_download\n')
    calls = []

    class Response(io.BytesIO):
        def getheader(self, name, default):
            return default

    class Connection:
        def request(self, method, path, headers):
            calls.append((method, path))
            if not status:
                raise TimeoutError(path)

        def getresponse(self):
            response = Response(body)
            response.status = status
            return response

        def close(self):
            pass

    monkeypatch.setattr(http.client, "HTTPSConnection", lambda *args, **kwargs: Connection())
    with caplog.at_level(logging.DEBUG):
        result = urlhaus_check.check()
    assert result == expected
    assert calls == [("GET", f"/v2/files/exports/{key}/recent.csv")]
    assert key not in result + caplog.text + capsys.readouterr().out
    assert select("urlhaus", body, {"fixture.example"}) == [
        {"host": "fixture.example", "category": "malware"}
    ]


def test_invalid_key_does_not_contact_provider(monkeypatch):
    monkeypatch.setenv("URLHAUS_AUTH_KEY", "invalid/key")
    monkeypatch.setattr(http.client, "HTTPSConnection", lambda *args, **kwargs: pytest.fail())
    assert urlhaus_check.check() == "missing_or_invalid"
