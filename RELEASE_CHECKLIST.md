# Release checklist

## Candidate workflow

Use the project's `0.<phase>.0` versioning convention and keep the manifest, package metadata, API status and reports aligned. Tag approved source `v0.14.0-beta.1` for the private candidate and `v0.14.0` only after stable promotion. Use an owner-controlled profile and an unpacked preview for beta. Stable keeps a distinct approved build, configuration and evidence record. Both start with no API endpoint. Hosted staging, when approved, uses a separate origin and signer.

- [x] Prepare the local production build and archive using the browser packager.
- [x] Verify two clean directory builds using identical Node, Python and lockfile inputs. Compare all five SHA-256 digests and keep both results with the candidate evidence. Stage each run in a separate `--output` directory to preserve retained archives.
- [ ] In the connected private repository, run **Security checks** from the default branch with a manual dispatch to produce a private candidate artifact. The workflow uploads the exact checkout commit alongside its checksums only after checks succeed and expires the CI copy after seven days. A public repository can run the same verification and build the artifacts locally for private distribution.
- [ ] Independently compare artifact checksums, readiness findings, CI results and the [beta matrix](BETA_TEST_PLAN.md). Preserve the approved candidate, evidence and previous stable build in owner-controlled storage.
- [ ] Confirm stage scope, candidate revision and explicit owner approval before external distribution.
- [ ] For stable promotion, close the release blockers, approve the final listing and disclosures, and separately approve any public backend deployment and Store submission.

See [release notes](CHANGELOG.md), [readiness](PRODUCTION_READINESS_REPORT.md), [install guide](docs/BUILD_GUIDE.md) and [rollback and incident steps](DISASTER_RECOVERY_GUIDE.md).
