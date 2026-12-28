"""Validate and archive production files from the five browser builds."""

import json
import re
import struct
from argparse import ArgumentParser
from hashlib import file_digest
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

BROWSERS = ("chrome", "edge", "brave", "firefox", "opera")
ROOT_FILES = {
    "manifest.json", "index.html", "popup.html", "background.js",
    "browser-protection.js", "INTER-LICENSE.txt", "DEPENDENCY-LICENSES.txt",
}
ASSET_EXTENSIONS = {".js", ".css", ".woff2"}
SOURCE = Path("extension/public/manifest.json")
MANIFEST = json.loads(SOURCE.read_text(encoding="utf-8"))
PACKAGE = json.loads(Path("package.json").read_text(encoding="utf-8"))
assert MANIFEST["version"] == PACKAGE["version"]
assert re.fullmatch(r"\d+\.\d+\.\d+", MANIFEST["version"])
assert MANIFEST["background"] == {"service_worker": "background.js", "type": "module"}
assert "script-src 'self';" in MANIFEST["content_security_policy"]["extension_pages"]
assert "object-src 'none';" in MANIFEST["content_security_policy"]["extension_pages"]
parser = ArgumentParser(description=__doc__)
parser.add_argument("--output", type=Path, default=Path("releases"))
release = parser.parse_args().output
checksums = []

for browser in BROWSERS:
    root = Path("dist-browsers") / browser
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["manifest_version"] == 3 and manifest["version"] == MANIFEST["version"]
    assert manifest["permissions"] == MANIFEST["permissions"]
    expected_optional = MANIFEST["optional_permissions"]
    if browser == "firefox":
        expected_optional = [item for item in expected_optional if item != "declarativeNetRequest"]
    assert manifest["optional_permissions"] == expected_optional
    assert manifest["optional_host_permissions"] == MANIFEST["optional_host_permissions"]
    assert manifest["content_security_policy"] == MANIFEST["content_security_policy"]
    assert "host_permissions" not in manifest and "content_scripts" not in manifest
    expected = set(ROOT_FILES)
    if browser == "firefox":
        assert manifest["background"] == {"page": "background.html"}
        assert "minimum_chrome_version" not in manifest
        assert manifest["browser_specific_settings"]["gecko"]["strict_min_version"] == "153.0"
        expected.add("background.html")
    else:
        assert manifest == MANIFEST
    files = sorted(
        (p for p in root.rglob("*") if p.is_file()),
        key=lambda path: path.relative_to(root).as_posix(),
    )
    paths = {p.relative_to(root).as_posix() for p in files}
    assert expected <= paths
    assert {f"icons/{n}.png" for n in (16, 32, 48, 128)} <= paths
    for size, filename in manifest["icons"].items():
        icon = (root / filename).read_bytes()
        assert icon.startswith(b"\x89PNG\r\n\x1a\n")
        assert struct.unpack(">II", icon[16:24]) == (int(size), int(size))
    for path in files:
        relative = path.relative_to(root)
        assert not path.is_symlink()
        assert (
            relative.as_posix() in expected
            or (relative.parent == Path("icons") and path.name in {"16.png", "32.png", "48.png", "128.png"})
            or (relative.parent == Path("assets") and path.suffix in ASSET_EXTENSIONS)
        ), f"Unexpected package file: {relative}"
        if path.suffix in {".js", ".html", ".json"}:
            assert not re.search(rb"https?://(?:localhost|127\.0\.0\.1)(?:[:/]|$)", path.read_bytes()), (
                f"Local endpoint in production file: {relative}"
            )
    release.mkdir(parents=True, exist_ok=True)
    archive = release / f"skypatra-{manifest['version']}-{browser}.zip"
    with ZipFile(archive, "w") as bundle:
        for path in files:
            entry = ZipInfo(path.relative_to(root).as_posix(), (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            bundle.writestr(entry, path.read_bytes(), ZIP_DEFLATED, compresslevel=9)
    with ZipFile(archive) as bundle:
        assert bundle.testzip() is None
    with archive.open("rb") as stream:
        checksums.append(f"{file_digest(stream, 'sha256').hexdigest()}  {archive.name}\n")
    print(f"{browser}: {len(files)} files, {archive.stat().st_size:,} bytes ({archive})")

(release / f"SHA256SUMS-{MANIFEST['version']}.txt").write_text(
    "".join(checksums), encoding="ascii", newline="\n"
)
