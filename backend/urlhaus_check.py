"""Private diagnostic for the URLhaus recent CSV export. No feed storage or publication."""

import csv
import http.client
import io
import logging
import os
import re
import time
from urllib.parse import urlsplit

import idna


def online_urls(body):
    for row in csv.reader(io.StringIO(body.decode("utf-8-sig"), newline=""), strict=True):
        if not row or row[0].startswith("#"):
            continue
        if len(row) < 5 or not row[0].isdigit() or row[3] not in {"online", "offline"}:
            raise ValueError("Invalid URLhaus record")
        if row[3] == "online" and row[4] == "malware_download":
            yield row[2]


def check():
    key = os.getenv("URLHAUS_AUTH_KEY", "")
    if not re.fullmatch(r"[a-zA-Z0-9_-]{8,128}", key):
        return "missing_or_invalid"
    deadline = time.monotonic() + 90
    connection = http.client.HTTPSConnection("urlhaus-api.abuse.ch", timeout=15)
    try:
        connection.request("GET", f"/v2/files/exports/{key}/recent.csv", headers={
            "User-Agent": "SkyPatra/0.14.0 private verification", "Accept-Encoding": "identity",
        })
        response = connection.getresponse()
        if response.status in (401, 403):
            return "denied"
        if response.status == 429:
            return "rate_limited"
        if response.status != 200:
            return f"http_{response.status}"
        logging.getLogger("uvicorn.error").info("URLhaus private check: HTTP 200 received")
        if response.getheader("Content-Encoding", "identity").lower() != "identity":
            return "invalid_encoding"
        body = bytearray()
        while chunk := response.read1(65536):
            if time.monotonic() >= deadline:
                return "timeout"
            if len(body) + len(chunk) > 64 * 1024 * 1024:
                return "oversized"
            body.extend(chunk)
        count = 0
        for value in online_urls(body):
            try:
                url = urlsplit(value)
                if url.scheme not in {"http", "https"} or url.username is not None or url.port == 0:
                    continue
                idna.encode(url.hostname or "", uts46=True, std3_rules=True)
            except ValueError:
                continue
            count += 1
        if time.monotonic() >= deadline:
            return "timeout"
        return f"authenticated parsed={count}" if count else "no_eligible_records"
    except TimeoutError:
        return "timeout"
    except (ValueError, csv.Error):
        return "invalid_csv"
    except (OSError, http.client.HTTPException):
        return "transport_error"
    finally:
        connection.close()


if __name__ == "__main__":
    print("URLhaus private check:", check())
