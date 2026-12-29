# Build and Release

**Pillar:** 11 — Infrastructure and Operations  
**Status:** PARTIALLY_IMPLEMENTED — build files and CI checks exist; artifact publication and deployment are not established.  
**Sources:** `backend/Dockerfile`, `backend/Makefile`, `frontend/package.json`, `.github/workflows/webpack.yml`

## Checked-in artifacts

| Artifact | Build source | Current evidence |
|---|---|---|
| Go API binary | `go build` / Makefile | Compiled from `backend/cmd/api` |
| Backend container | `backend/Dockerfile` | Multi-stage Go build; final image copies the Go binary only |
| Frontend | Next.js build | `.next` output from `npm run build` |

The backend image installs Python 3 and copies `backend/internal/ai/python/script.py` and `policy.json`. The Go API logs a warning and continues if the Python AI process cannot start, so deployments should check the AI health endpoint as well as API health.

## CI and release

The GitHub workflow runs frontend lint/typecheck/build and backend migration validation, Go tests, and binary build. It does not publish a container or deploy it. No release tag/artifact registry or production environment was verified. CI configuration is not evidence that a particular run passed.
