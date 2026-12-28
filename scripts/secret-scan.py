"""Fail on new Gitleaks findings, including changes to reviewed fixture lines."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

baseline = Path(__file__).with_name("synthetic-fixtures.json")
result = subprocess.run(
    ["gitleaks", "dir", ".", "--no-banner", "--redact=100", "--config=scripts/gitleaks.toml", "--report-path=-",
     "--report-format=json", "--log-level=error", "--max-target-megabytes=4"],
    capture_output=True,
)
if result.returncode not in (0, 1):
    sys.exit("Gitleaks did not finish.")
allowed = set(json.loads(baseline.read_text()))
unexpected = 0
for item in json.loads(result.stdout or b"[]") or []:
    path = Path(item["File"])
    if not path.is_file():
        sys.exit("Cannot verify a finding.")
    lines = path.read_bytes().splitlines()
    line = lines[item["StartLine"] - 1]
    digest = hashlib.sha256(line).hexdigest()
    fingerprint = "-".join(digest[i:i+8] for i in range(0,64,8))
    key = f"{path.as_posix()}:{item['RuleID']}:{fingerprint}"
    if key not in allowed:
        print("Review", path, item["StartLine"], item["RuleID"])
        unexpected += 1
print("Unreviewed findings", unexpected)
sys.exit(bool(unexpected))
