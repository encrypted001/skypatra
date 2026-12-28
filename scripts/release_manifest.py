"""Verify a five-browser candidate and record only evidence available to this run."""

import argparse
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path
from zipfile import ZipFile


def check(condition, message):
    if not condition:
        raise SystemExit(message)


def provenance(directory, hosted):
    if not hosted:
        return {"kind": "local-candidate", "commit": None, "run": None}
    check(os.getenv("GITHUB_ACTIONS") == "true", "Hosted run required")
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    check(re.fullmatch("[0-9a-f]{40}", commit) and commit == os.environ["GITHUB_SHA"],
          "Checkout differs from workflow revision")
    check((directory / "SOURCE_COMMIT.txt").read_text().strip() == commit, "Source record mismatch")
    check(not subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=no"]),
          "Tracked files changed during build")
    return {"kind": "github-actions", "commit": commit, "repository": os.environ["GITHUB_REPOSITORY"],
            "run": os.environ["GITHUB_RUN_ID"], "attempt": os.environ["GITHUB_RUN_ATTEMPT"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--hosted", action="store_true")
    args = parser.parse_args()
    version = json.loads(Path("package.json").read_text(encoding="utf-8"))["version"]
    directory = args.directory
    sums = (directory / f"SHA256SUMS-{version}.txt").read_text(encoding="ascii").splitlines()
    expected = {f"skypatra-{version}-{browser}.zip" for browser in ("chrome", "edge", "brave", "firefox", "opera")}
    check(len(sums) == 5 and {path.name for path in directory.glob("*.zip")} == expected,
          "Unexpected archive inventory")
    files = []
    for line in sums:
        digest, name = line.split()
        check(name in expected, "Invalid checksum entry")
        expected.remove(name)
        path = directory / name
        check(hashlib.sha256(path.read_bytes()).hexdigest() == digest, "Checksum mismatch")
        browser = path.stem.rsplit("-", 1)[-1]
        root = Path("dist-browsers") / browser
        paths = {file.relative_to(root).as_posix() for file in root.rglob("*") if file.is_file()}
        with ZipFile(path) as archive:
            check(archive.testzip() is None and set(archive.namelist()) == paths and
                  len(archive.namelist()) == len(paths), "Archive inventory mismatch")
            check(json.loads(archive.read("manifest.json"))["version"] == version, "Wrong manifest version")
            entries = []
            for filename in sorted(paths):
                data = archive.read(filename)
                check(data == (root / filename).read_bytes(), "Build content mismatch")
                entries.append({"path": filename, "sha256": hashlib.sha256(data).hexdigest()})
        files.append({"name": name, "sha256": digest, "bytes": path.stat().st_size, "files": entries})
    record = {"version": version, "provenance": provenance(directory, args.hosted), "artifacts": files}
    (directory / "ARTIFACT_MANIFEST.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    print("Five archives verified against unpacked builds and checksum manifest.")


if __name__ == "__main__":
    main()
