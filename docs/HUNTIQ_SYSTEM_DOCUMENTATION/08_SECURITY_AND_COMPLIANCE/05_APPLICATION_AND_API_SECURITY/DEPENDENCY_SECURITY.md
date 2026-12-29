# Dependency Security

**Pillar:** 08 — Security and Compliance  
**Status:** PARTIALLY_DOCUMENTED — dependency manifests and the checked-in CI workflow were reviewed; no vulnerability scan result is recorded.  
**Sources:** `backend/go.mod`, `backend/go.sum`, `frontend/package.json`, frontend lockfile, `.github/workflows/webpack.yml`, `backend/Dockerfile`

## Dependency Management

The backend declares Go modules in `go.mod` and checks in `go.sum`. The frontend declares Next.js, React, TypeScript, and build/lint dependencies in `package.json`; the lockfile records the resolved frontend dependency tree. The Python AI script imports standard-library modules, so it has no separate Python package manifest in the checked-in source.

These files establish declared/resolved dependencies, not that their current versions have no known vulnerabilities. No automated dependency alert configuration or vulnerability scanner was found in the reviewed CI workflow. The workflow runs frontend lint, type checking, build, and Go tests; those commands are not vulnerability scans. No scan output or security review of transitive dependencies is recorded here.

## Operational Boundary

`go.sum` and the frontend lockfile support repeatable dependency resolution and integrity checking. They do not replace vulnerability monitoring. The checked-in backend container installs Python 3 from Alpine and packages the AI script and policy; Python's package version follows the Alpine 3.20 repository. Continue monitoring the base image and runtime packages for vulnerabilities.

## Review Actions

- Review direct and transitive Go and npm dependencies with maintained vulnerability tooling as part of release checks.
- Record scanner name, database/update date, scope, findings, and disposition for each run.
- Review the base image and runtime packages separately from application manifests.
- Keep the lockfiles synchronized with manifest updates and CI installation commands.
