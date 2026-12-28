"""Compare an offline lexical model with the fixed warning policy.

Reads archived benchmark data. No network access and no raw URL output.
"""

import argparse
import csv
from dataclasses import dataclass
import hashlib
import io
from itertools import groupby
import ipaddress
import json
import math
from pathlib import Path
import random
import re
import subprocess
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET
import zipfile

import idna


class SuffixList:
    def __init__(self, filename):
        self.rules = set()
        self.exceptions = set()
        for line in filename.read_text(encoding="utf-8").splitlines():
            rule = line.split("//", 1)[0].strip()
            if not rule:
                continue
            prefix = rule[:1]
            suffix = idna.encode(rule.lstrip("!*."), uts46=True).decode()
            if prefix == "!":
                self.exceptions.add(suffix)
            else:
                self.rules.add(("*." if prefix == "*" else "") + suffix)

    def group(self, hostname):
        labels = hostname.split(".")
        suffix_size = 1
        for index in range(len(labels)):
            suffix = ".".join(labels[index:])
            if suffix in self.exceptions:
                return ".".join(labels[index:])
            if suffix in self.rules or "*." + ".".join(labels[index + 1:]) in self.rules:
                suffix_size = max(suffix_size, len(labels) - index)
        return ".".join(labels[-suffix_size - 1:])


@dataclass(frozen=True)
class Sample:
    url: str
    phishing: int
    https: bool
    group: str
    features: tuple


FEATURES = (
    "host_length", "path_length", "host_depth", "host_digit_ratio",
    "host_dash_ratio", "path_depth", "query_present", "ipv4_or_ipv6",
    "userinfo_present", "idna_present", "path_contains_escape",
)


def decode_sample(raw, label, suffixes):
    raw = raw.strip()
    if len(raw) > 8192 or label not in (0, 1):
        return None
    try:
        explicit = "://" in raw
        url = urlsplit(raw if explicit else "https://" + raw)
        if url.scheme not in ("http", "https") or not url.hostname:
            return None
        host = url.hostname.rstrip(".")
        try:
            address = ipaddress.ip_address(host)
            host, is_ip = str(address), True
        except ValueError:
            host, is_ip = idna.encode(host, uts46=True, std3_rules=True).decode(), False
        port = url.port
    except (ValueError, UnicodeError):
        return None
    group = host if is_ip else suffixes.group(host)
    path = url.path or "/"
    features = (
        min(len(host), 80) / 80, min(len(path), 200) / 200,
        min(host.count("."), 6) / 6, sum(c.isdigit() for c in host) / len(host),
        host.count("-") / len(host), min(path.count("/"), 12) / 12,
        bool(url.query), is_ip, url.username is not None,
        any(label.startswith("xn--") for label in host.split(".")),
        bool(re.search(r"%[a-fA-F0-9]{2}", path)),
    )
    # Ignore fragments and default ports when de-duplicating. The grouping
    # below also keeps different paths for a registrable domain together.
    authority = f"[{host}]" if ":" in host else host
    if port is not None and port != (443 if url.scheme == "https" else 80):
        authority += f":{port}"
    identity = (url.scheme, url.username, url.password, authority, path, url.query)
    return identity, Sample(raw, label, explicit and url.scheme == "https", group, features)


def unique_samples(rows, suffixes):
    samples = {}
    conflicts = set()
    invalid = 0
    for raw, label in rows:
        decoded = decode_sample(raw, label, suffixes)
        if decoded is None:
            invalid += 1
            continue
        ident, item = decoded
        if ident in samples and samples[ident].phishing != item.phishing:
            conflicts.add(ident)
        else:
            samples.setdefault(ident, item)
    return [item for key, item in samples.items() if key not in conflicts], {
        "invalidRows": invalid, "conflictingIdentities": len(conflicts),
    }


def transfer_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        yield from ((row["url"], int(row["label"])) for row in csv.DictReader(stream))


def balanced_rows(path):
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    with zipfile.ZipFile(path) as archive:
        strings = [
            "".join(t.text or "" for t in entry.iter(ns + "t"))
            for entry in ET.fromstring(archive.read("xl/sharedStrings.xml"))
        ]
        sheet = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
    rows = iter(sheet.iter(ns + "row"))

    def value(cell):
        raw = cell.findtext(ns + "v")
        return strings[int(raw)] if cell.attrib.get("t") == "s" else raw

    if [value(cell) for cell in next(rows)] != ["Labels", "URLs"]:
        raise ValueError("Unexpected PhishDataset column format")
    for row in rows:
        label, url = [value(cell) for cell in row]
        yield url, int(label)


def uci_rows(path):
    with zipfile.ZipFile(path) as archive:
        with archive.open("PhiUSIIL_Phishing_URL_Dataset.csv") as source:
            for row in csv.DictReader(io.TextIOWrapper(source, encoding="utf-8-sig")):
                yield row["URL"], 1 - int(row["label"])


def probability(row, weights):
    logit = weights[0] + sum(w * x for w, x in zip(weights[1:], row.features))
    return 1 / (1 + math.exp(-max(-60, min(60, logit))))


def fit(rows):
    if {row.phishing for row in rows} != {0, 1}:
        raise ValueError("Training requires both classes")
    weights = [0.0] * (1 + len(FEATURES))
    ordered = list(rows)
    rng = random.Random(2026)
    for _ in range(32):
        rng.shuffle(ordered)
        for offset in range(0, len(ordered), 256):
            chunk = ordered[offset:offset + 256]
            gradients = [0.0] * len(weights)
            for row in chunk:
                error = probability(row, weights) - row.phishing
                gradients[0] += error
                for index, value in enumerate(row.features, start=1):
                    gradients[index] += error * value
            for index, gradient in enumerate(gradients):
                penalty = 0.002 * weights[index] if index else 0
                weights[index] -= 0.6 * (gradient / len(chunk) + penalty)
    return weights


def confusion(decisions):
    tp = fp = tn = fn = 0
    for predicted, actual in decisions:
        tp += predicted and actual
        fp += predicted and not actual
        tn += not predicted and not actual
        fn += not predicted and actual

    def ratio(top, bottom):
        return top / bottom if bottom else None

    return {
        "tp": tp, "fp": fp, "tn": tn, "fn": fn,
        "precision": ratio(tp, tp + fp),
        "recall": ratio(tp, tp + fn),
        "f1": ratio(2 * tp, 2 * tp + fp + fn),
        "falsePositiveRate": ratio(fp, fp + tn),
    }


def choose_threshold(rows, weights):
    if {row.phishing for row in rows} != {0, 1}:
        raise ValueError("Validation requires both classes")
    ranked = sorted(((probability(row, weights), row.phishing) for row in rows), reverse=True)
    cap = sum(not row.phishing for row in rows) * 0.01
    tp = fp = best_tp = 0
    threshold = 1.01
    for score, records in groupby(ranked, key=lambda record: record[0]):
        labels = [label for _, label in records]
        tp += sum(labels)
        fp += len(labels) - sum(labels)
        if fp > cap:
            break
        if tp > best_tp:
            threshold, best_tp = score, tp
    return threshold


def production_policy(rows, script):
    inputs = "".join(json.dumps({"url": row.url, "label": str(row.phishing)}) + "\n" for row in rows)
    run = subprocess.run(
        ["node", "--import", "tsx", str(script), "--phishing-label-one"],
        input=inputs, text=True, encoding="utf-8", capture_output=True,
    )
    if run.returncode:
        raise SystemExit("The offline URL policy runner failed. Check Node and the TSX installation.")
    return json.loads(run.stdout)["comparisons"]["all"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("train", "validation", "phishdataset", "phiusiil", "psl"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--policy", type=Path, default=Path("scripts/site-corpus.ts"))
    args = parser.parse_args()
    suffixes = SuffixList(args.psl)
    original = {
        "train": unique_samples(transfer_rows(args.train), suffixes),
        "validation": unique_samples(transfer_rows(args.validation), suffixes),
        "PhishDataset": unique_samples(balanced_rows(args.phishdataset), suffixes),
        "PhiUSIIL": unique_samples(uci_rows(args.phiusiil), suffixes),
    }
    holdouts = {key: [row for row in original[key][0] if row.https] for key in ("PhishDataset", "PhiUSIIL")}
    test_groups = {row.group for rows in holdouts.values() for row in rows}
    validation = [row for row in original["validation"][0] if row.group not in test_groups]
    val_groups = {row.group for row in validation}
    train = [row for row in original["train"][0] if row.group not in test_groups | val_groups]
    assert not ({row.group for row in train} & (test_groups | val_groups))
    assert not (val_groups & test_groups)
    weights = fit(train)
    threshold = choose_threshold(validation, weights)
    report = {
        "inputs": {name: hashlib.sha256(getattr(args, name).read_bytes()).hexdigest()
                   for name in ("train", "validation", "phishdataset", "phiusiil", "psl")},
        "trainingRows": len(train),
        "validationRows": len(validation),
        "excludedTrainDomainOverlap": len(original["train"][0]) - len(train),
        "excludedValidationDomainOverlap": len(original["validation"][0]) - len(validation),
        "sampleCleaning": {name: counts for name, (_, counts) in original.items()},
        "features": FEATURES, "weights": weights, "threshold": threshold,
        "validation": confusion((probability(row, weights) >= threshold, row.phishing) for row in validation),
        "httpsHoldouts": {
            name: {"rows": len(rows),
                   "candidate": confusion((probability(row, weights) >= threshold, row.phishing) for row in rows),
                   "production": production_policy(rows, args.policy)}
            for name, rows in holdouts.items()
        },
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
