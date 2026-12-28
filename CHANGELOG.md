# Changelog

## 0.14.0 · Production readiness candidate

- Prepared the optional metadata service for Render Free with a pinned runtime, explicit environment validation, bounded worker configuration, separate health and metadata budgets, and fixed-text server failure logs.
- Kept metadata retries within the existing shared deadline and added retries for temporary fetch failures.
- Preserved offline inspection and signed threat data handling, with an empty threat database by default.
- Added production archive gates, a browser restart regression, a manually generated CI candidate artifact, and deployment, recovery and store-review documentation.
- Known issues include low URL-only warning recall, outstanding feed rights and validation, Free-tier cold starts, and manual native browser and provider verification. [Phase 14 report](PHASE_14_REPORT.md)

## 0.13.0

Added signed operator threat snapshots and optional browser notifications. [Phase 13 report](PHASE_13_REPORT.md)

## 0.12.0

Added explainable page scoring, optional local threat lists and navigation controls. [Phase 12 report](PHASE_12_REPORT.md)

## 0.11.0

Added on-demand page checks, password disclosure detection and bounded metadata retries. [Phase 11 report](PHASE_11_REPORT.md)
