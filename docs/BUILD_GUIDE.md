# Build and install Skypatra.ai

Install Node 24 LTS and Python 3.14, then run:

```sh
npm ci
npm run build:all
npm run package:browsers
```

Run `npm run build` to refresh the legacy Chromium installation directory `dist/`. The per-browser commands also work individually:

| Browser | Command                 | Installation guide             |
| ------- | ----------------------- | ------------------------------ |
| Chrome  | `npm run build:chrome`  | [Chrome](browsers/CHROME.md)   |
| Edge    | `npm run build:edge`    | [Edge](browsers/EDGE.md)       |
| Brave   | `npm run build:brave`   | [Brave](browsers/BRAVE.md)     |
| Firefox | `npm run build:firefox` | [Firefox](browsers/FIREFOX.md) |
| Opera   | `npm run build:opera`   | [Opera](browsers/OPERA.md)     |

Unpacked builds are under `dist-browsers/<browser>/`. The packaging script checks manifest settings, allowed production files and ZIP integrity. By default it writes versioned archives and a matching SHA-256 manifest to `releases/`. To stage a local rebuild while preserving the retained release archives, run `npm run package:browsers -- --output test-results/local-candidate`. A reproducibility check uses identical Node, Python and dependency versions in two independent build roots. Each archive has the manifest at its root. Signing and store submission require explicit approval.

To verify the archives on Windows, run the following in PowerShell from the repository root. Each file should report `True`.

```powershell
Get-Content releases/SHA256SUMS-0.14.0.txt | ForEach-Object {
    $expected, $name = $_ -split '\s+'
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath "releases/$name").Hash
    [pscustomobject]@{ Archive = $name; Verified = $actual -eq $expected }
}
```

## Store listing

**Version** 0.14.0 candidate

**Description** Skypatra.ai inspects text on your device for sensitive data and risky AI instructions. Use Check current page for local warnings about links, forms and scripts. Optional navigation blocking uses reviewed threat lists. Review findings and suggested redactions before sharing. Enable optional protection for supported AI sites or authorized custom HTTPS hosts. The core scanner works offline.

**Permission disclosures** See the [permissions guide](../PERMISSIONS.md), [privacy policy draft](PRIVACY_POLICY.md), and [architecture](CROSS_BROWSER_ARCHITECTURE.md). A public contact and hosted privacy URL remain publication requirements.

**Release notes** See the [Phase 14 report](../PHASE_14_REPORT.md), [remaining blockers](../REMAINING_BLOCKERS.md) and [provider matrix](AI_PLATFORM_COMPATIBILITY.md).
