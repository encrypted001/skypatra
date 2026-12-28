# Automated test and security results

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript and ESLint | Passed | Source and tests |
| Vitest | 180 passed, 0 failed, 0 skipped | Nine unit suites, including scan accuracy, bounded input, signed rules, privacy, settings recovery and simulated backend retry |
| Pytest | 9 passed, 0 failed, 0 skipped | FastAPI request handling, origin checks, rate limits and artifacts |
| Playwright | 12 passed, 0 failed, 0 skipped | Three tests each in Chromium, Chrome, Edge and Brave on the final builds |
| Firefox BiDi | 1 smoke passed | Firefox 162.0.2, temporary installation and offline inspection |
| Core V8 function coverage | 93.75% (255/272) | All 26 files under `security/`. The CI gate requires at least 85% function coverage |
| Core nested V8 range coverage | 74.92% (472/630) | Supplemental execution measurement, with room to improve edge-path coverage |
| npm audit | Zero known vulnerabilities | Locked JavaScript dependencies |
| pip-audit | Zero known vulnerabilities | Pinned runtime Python requirements |
| Gitleaks | Zero unreviewed findings | Local source snapshot and exact-line reviewed synthetic fixtures |
| Semgrep Community Edition | Zero findings | Three checked-in rules across 62 parsed source files |
| Archive validation | Five packages passed | Manifest, permissions, file allowlist, ZIP integrity and SHA-256 hashes |

The native coverage runner uses Node V8 data and maps executable script URLs to the core security directory. It checks that each core file is represented and merges hits from separate Vitest workers. Function and nested range coverage are different measures. The report is available at `coverage/security-coverage.json` after running `npm run test:coverage`.

GitHub Actions is configured to build the five targets and verify unit, backend, Chromium, Firefox, dependency, secret and static analysis checks. The workflow uploads ZIPs, checksum manifests and the coverage summary after a successful run. Hosted CI execution and store signing remain separate.

See [browser regressions](BROWSER_REGRESSION_REPORT.md) for Playwright and Firefox results, and [known issues](KNOWN_ISSUES.md) for unmeasured or manual checks.
