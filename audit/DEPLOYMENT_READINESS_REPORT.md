# Deployment readiness

**NO-GO for production backend deployment.** The local backend and Blueprint pass defined checks. No service named SkyPatra or Aegrix, including the Blueprint name `aegrix-ai-metadata`, was found in the compact service inventory for the authorized Render workspace. Five services were returned. The audit did not inspect unrelated service details or infer ownership from unrelated names. A renamed or differently hosted service remains possible. No infrastructure was created, modified, restarted or upgraded.

| Area | Evidence | Readiness |
| --- | --- | --- |
| Render Blueprint | `render.yaml` describes one Python web service on Free with `/health`, auto-deploy off and Python 3.14.11. Public schema validation passed using the retained schema. | Configured and validated locally |
| Runtime and health | Backend pytest and `pip check` passed under the pinned runtime. Fresh loopback startup took 5.556 s. Health, metadata and rules version returned 200 and unpublished artifact endpoints returned 404. Prior 0.14.0 load measured 3.44 s startup and 56 successful metadata requests, with 429 at quota and health still available. | Local only |
| API and environment | Extension defaults to no remote service. Render supports an exact optional origin, proxy trust is disabled, no production token is in the extension and signed artifacts are optional. | Local and fixture validated |
| Hosted TLS and cold path | HTTPS client path and no-redirect policy are implemented. No identifiable live endpoint or metrics bound to the project. | BLOCKED |
| Hosted authorization and monitoring | `DEPLOYMENT_GUIDE.md` describes readiness, storage and monitoring. The deployment of these controls, real cold start and ingress identity remain unknown. | BLOCKED |
| CI and publication | `.github/workflows/security.yml` covers local validation and has a private explicit dispatch artifact condition. No Git history, CI job record or protected branch evidence available. | PARTIAL |
| ZIP integrity and provenance | Five retained and five fresh ZIPs validated independently. Contents differ across all five. The Chrome diff includes stylesheet build output and an updated embedded policy paragraph. The audit cannot establish the retained archive came from the exact current source. | Integrity verified; provenance/reproducibility open |
| Rollback | `DISASTER_RECOVERY_GUIDE.md`, release history and prior ZIPs are available. No live rollback or deployment performed. | PARTIAL |
| Additional spend | This audit incurred ₹0. Hosted service billing was not measured. | Audit cost confirmed |

Render positions Free instances for preview. The plan is limited by idle spin-down, a shared workspace allowance and no durable disk for the web service. Host readiness and origin/TLS evidence require an approved staging target and budget check. [Render Free](https://render.com/docs/free) · [Render health checks](https://render.com/docs/health-checks)

The next hosting gate is to have the owner identify the exact intended service or authorize a scope for staging, independently approve the intended origin and feed signer, and run a read-only health, TLS, cold-start, freshness and rollback evidence review. [Remaining tasks](REMAINING_TASKS_ROADMAP.md)
