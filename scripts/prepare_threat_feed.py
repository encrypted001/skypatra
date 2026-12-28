"""Operator-only, opt-in feed preparation. Never import this into the web service."""

import argparse
from calendar import monthrange
import csv
from datetime import datetime, timezone
import hashlib
import io
import json
import os
import re
import tempfile
import time
from email.utils import parsedate_to_datetime
from pathlib import Path
from time import monotonic
from urllib.parse import urlsplit

import httpx
import idna


SOURCES = {
    "urlhaus": ("URLHAUS_AUTH_KEY", "https://urlhaus-api.abuse.ch/v2/files/exports/{key}/recent.csv", 300),
    "phishtank": ("PHISHTANK_APP_KEY", "https://data.phishtank.com/data/{key}/online-valid.csv", 3600),
    "cert-pl": (None, "https://hole.cert.pl/domains/v2/domains.json", 300),
}
MAX_BYTES = 64 * 1024 * 1024
FETCH_TIMEOUT = 30
HOST = re.compile(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]")


def normalize(value):
    if not isinstance(value, str):
        raise ValueError("Invalid host")
    host = idna.encode(value.strip(), uts46=True, std3_rules=True).decode("ascii").removesuffix(".")
    if len(host) > 253 or not HOST.fullmatch(host):
        raise ValueError("Invalid host")
    return host


def cert_date(value):
    if not isinstance(value, str):
        raise ValueError("Invalid CERT Polska timestamp")
    date = datetime.fromisoformat(value)
    if date.tzinfo is None or "T" not in value:
        raise ValueError("Expected a timezone-aware CERT Polska timestamp")
    return date.astimezone(timezone.utc)


def cert_matches(body, reviewed, now):
    records = json.loads(body)
    if not isinstance(records, list) or not records:
        raise ValueError("Expected a complete CERT Polska JSON list")
    seen = {}
    for record in records:
        if not isinstance(record, dict):
            raise ValueError("Invalid CERT Polska record")
        record_id = record["RegisterPositionId"]
        if type(record_id) is not int or record_id < 1:
            raise ValueError("Invalid CERT Polska record ID")
        host = normalize(record["DomainAddress"])
        inserted = cert_date(record["InsertDate"])
        deleted = record["DeleteDate"]
        if deleted is not None and cert_date(deleted) < inserted:
            raise ValueError("CERT Polska removal predates insertion")
        if host not in reviewed or inserted.timestamp() > now:
            continue
        year_offset, month_offset = divmod(inserted.month - 1 + 6, 12)
        year, month = inserted.year + year_offset, month_offset + 1
        expires = inserted.replace(
            year=year, month=month, day=min(inserted.day, monthrange(year, month)[1])
        ).timestamp()
        rank = (inserted, record_id)
        previous = seen.get(host)
        if previous is None or rank > previous[0]:
            seen[host] = (rank, expires if deleted is None else 0)
        elif rank == previous[0] and deleted is not None:
            seen[host] = (rank, 0)
    return {host: int(end) for host, (_, end) in seen.items() if end > now}


def select(source, body, reviewed):
    lines = io.StringIO(body.decode("utf-8-sig"), newline="")
    matches = set()
    rows = csv.reader(lines, strict=True)
    if source == "phishtank":
        header = next(rows, [])
        if header != ["phish_id", "url", "phish_detail_url", "submission_time",
                      "verified", "verification_time", "online", "target"]:
            raise ValueError("Unexpected PhishTank schema")
    for row in rows:
        if not row or (source == "urlhaus" and row[0].startswith("#")):
            continue
        if len(row) < 5 or not row[0].isdigit():
            raise ValueError("Invalid feed row")
        if source == "urlhaus":
            if row[3] != "online" or row[4] != "malware_download":
                continue
            value = row[2]
        else:
            if len(row) != 8:
                raise ValueError("Invalid PhishTank row")
            if row[4] != "yes" or row[6] != "yes":
                continue
            value = row[1]
        try:
            url = urlsplit(value)
            if url.scheme not in {"http", "https"} or url.username is not None or url.port == 0:
                continue
            host = normalize(url.hostname or "")
        except ValueError:
            continue
        if host in reviewed:
            matches.add(host)
    if not matches:
        raise ValueError("No reviewed matches. Use the separate signed withdrawal procedure.")
    category = "malware" if source == "urlhaus" else "phishing"
    return [{"host": host, "category": category} for host in sorted(matches)]


def save_cache(path, data):
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as stream:
        json.dump(data, stream)
    os.replace(stream.name, path)


def retry_seconds(value, now):
    if value.isdecimal():
        return int(value)
    try:
        return int(parsedate_to_datetime(value).timestamp() - now) + 1
    except (ValueError, TypeError, OverflowError):
        return 3600


def validate_cert_freshness(response, now, previous=None):
    # CERT Polska publishes a five-minute refresh interval. A stale or
    # unverifiable response must not extend the lifetime of a candidate.
    header = response.headers.get("Last-Modified")
    modified = (
        int(parsedate_to_datetime(header).timestamp()) if header
        else previous if response.status_code == 304 else None
    )
    interval = SOURCES["cert-pl"][2]
    if type(modified) is not int or not -30 <= now - modified < interval:
        raise ValueError("CERT Polska response outside the freshness window")
    if response.status_code == 304 and modified != previous:
        raise ValueError("Conditional response cannot renew CERT Polska freshness")
    return modified + interval


def prepare(source, reviewed, directory, client, now):
    variable, template, interval = SOURCES[source]
    key = os.getenv(variable, "") if variable else ""
    if variable and not re.fullmatch(r"[a-zA-Z0-9_-]{8,128}", key):
        raise ValueError("Missing or invalid operator credential")
    is_cert = source == "cert-pl"
    if (not reviewed and not is_cert) or len(reviewed) > 500:
        raise ValueError("Review between 1 and 500 exact hosts")
    path = directory / (source + ".json")
    cache = json.loads(path.read_text()) if path.exists() else {}
    if now < cache.get("next", 0):
        raise ValueError("Provider cooldown active")
    fingerprint = hashlib.sha256("\n".join(sorted(reviewed)).encode()).hexdigest()
    headers = {"User-Agent": "SkyPatra-AI/0.14.0 operator-feed", "Accept-Encoding": "identity"}
    if cache.get("review") == fingerprint and cache.get("etag") and (
        not is_cert or type(cache.get("cert_modified")) is int
    ):
        headers["If-None-Match"] = cache["etag"]
    # Persist the attempt before sending the request, including on network failure.
    cache["next"] = now + interval
    save_cache(path, cache)
    expires = now + interval
    started = monotonic()
    with client.stream("GET", template.format(key=key), headers=headers, follow_redirects=False) as response:
        if response.status_code in {401, 403}:
            cache["next"] = now + max(interval, 3600)
            save_cache(path, cache)
            raise ValueError("Provider authorization denied")
        if response.status_code in {429, 503}:
            delay = retry_seconds(response.headers.get("Retry-After", ""), now)
            cache["next"] = max(cache["next"], now + delay)
            save_cache(path, cache)
            raise ValueError("Provider unavailable")
        if is_cert and response.status_code in {200, 304}:
            expires = validate_cert_freshness(response, now, cache.get("cert_modified"))
            if expires - interval < cache.get("cert_modified", 0):
                raise ValueError("CERT Polska source moved backwards")
        if response.status_code == 304 and "If-None-Match" in headers:
            if is_cert:
                matches = cache["cert_matches"]
            else:
                entries = cache["entries"]
        elif response.status_code == 200:
            if response.headers.get("Content-Encoding", "identity").lower() != "identity":
                raise ValueError("Unexpected encoding")
            body = bytearray()
            for chunk in response.iter_bytes(chunk_size=65536):
                if monotonic() - started >= FETCH_TIMEOUT:
                    raise ValueError("Feed download timed out")
                if len(body) + len(chunk) > MAX_BYTES:
                    raise ValueError("Feed too large")
                body.extend(chunk)
            if is_cert:
                if response.headers.get("Content-Type", "").split(";", 1)[0].strip().lower() != "application/json":
                    raise ValueError("Expected CERT Polska JSON media type")
                matches = cert_matches(body, reviewed, now)
            else:
                entries = select(source, body, reviewed)
            if now + monotonic() - started >= min(expires, now + FETCH_TIMEOUT):
                raise ValueError("Feed expired or exceeded its deadline")
            etag = response.headers.get("ETag", "")
            cache.update(review=fingerprint,
                         etag=etag if len(etag) <= 256 and (not key or key not in etag) else "")
            if is_cert:
                cache.pop("entries", None)
                cache.update(cert_modified=expires - interval, cert_matches=matches)
            else:
                cache["entries"] = entries
            save_cache(path, cache)
        else:
            raise ValueError("Unexpected provider response")
    if now + monotonic() - started >= min(expires, now + FETCH_TIMEOUT):
        raise ValueError("Feed expired or exceeded its deadline")
    category = "malware" if source == "urlhaus" else "phishing"
    if is_cert:
        if not isinstance(matches, dict) or any(
            host not in reviewed or type(end) is not int for host, end in matches.items()
        ):
            raise ValueError("Invalid cached CERT Polska result")
        current = now + monotonic() - started
        active = {host: end for host, end in matches.items() if end > current}
        expires = min([expires, *active.values()])
        entries = [{"host": host, "category": category} for host in sorted(active)]
    elif not entries or any(item != {"host": item["host"], "category": category}
                          or item["host"] not in reviewed for item in entries):
        raise ValueError("Invalid cached result")
    return {"version": 1, "updated": now * 1000, "expires": expires * 1000, "entries": entries}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", choices=SOURCES)
    parser.add_argument("reviewed", type=Path, help="Private file of reviewed exact hostnames")
    parser.add_argument("directory", type=Path, help="Private operator directory outside the repository")
    parser.add_argument("--approved", action="store_true", help="Confirm access and redistribution rights")
    parser.add_argument("--withdraw", action="store_true", help="Require an empty CERT Polska result using '-' instead of a host file")
    args = parser.parse_args()
    directory = args.directory.resolve()
    if not args.approved or directory.is_relative_to(Path(__file__).resolve().parents[1]):
        parser.error("Approval and an external operator directory are required")
    if args.withdraw != (args.source == "cert-pl" and args.reviewed == Path("-")):
        parser.error("Use --withdraw with cert-pl and '-' instead of a host file")
    try:
        reviewed = set() if args.withdraw else {
            normalize(line) for line in args.reviewed.read_text(encoding="utf-8-sig").splitlines() if line.strip()
        }
        if not args.withdraw and not reviewed:
            raise ValueError("No reviewed hosts")
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        with httpx.Client(timeout=httpx.Timeout(8, connect=12), trust_env=False) as client:
            candidate = prepare(args.source, reviewed, directory, client, int(time.time()))
        with (directory / f"candidate-{args.source}-{candidate['updated']}.json").open("x") as output:
            json.dump(candidate, output, separators=(",", ":"))
        print("Unsigned candidate prepared for operator review.")
    except (ValueError, OSError, httpx.HTTPError, csv.Error, KeyError, TypeError):
        # Exceptions from HTTP libraries can contain a credential-bearing URL.
        raise SystemExit("Feed preparation failed. Check rights, credentials, cooldown and format.") from None


if __name__ == "__main__":
    main()
