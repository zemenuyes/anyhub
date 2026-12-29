# Deployment Security

**Pillar:** 08 — Security and Compliance  
**Status:** PARTIALLY_IMPLEMENTED — a Docker build and CI workflow exist; production deployment and several runtime dependencies are not packaged/configured.  
**Sources:** `backend/Dockerfile`, `.github/workflows/webpack.yml`, `backend/internal/config/config.go`, `backend/cmd/api/main.go`

## Build and CI

The backend Dockerfile uses a Go builder and an Alpine runtime, copies the API binary and AI assets, and installs Python 3. API startup logs a warning and continues if the AI supervisor cannot start; deployments should monitor the AI health endpoint separately from the API health endpoint.

The checked-in GitHub Actions workflow runs frontend lint, typecheck, and build; backend migration validation, Go tests, and API build. No dependency vulnerability scanner or deployment step was found in that workflow. This describes checked-in CI configuration, not the status of recent runs.

## Runtime configuration

`APP_ENV=development` enables development behavior, but the development OTP console and payment simulator also require their explicit enable flags; the OTP console additionally uses test-account restrictions. The CSRF cookie `Secure` flag and admin session cookie setting depend on `DevMode`. Do not enable development mode in production.

Production secret handling, image persistence, Python AI runtime availability, TLS termination, and provider credentials depend on deployment configuration and were not verified. The Dockerfile does not copy `.env`; never place production credentials in an image or source control.
