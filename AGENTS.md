# AGENTS.md — HUNTIQ

Working instructions for any engineer or AI agent on this repository.

## Product rules (non-negotiable)

- **One master user identity.** One global membership: Normal, Gold, Premium or
  Ultra. Never create parallel account types or duplicate membership rows per
  activity.
- **Buyer and seller are activities, not account types.** The same user is
  simultaneously a buyer, seller, landlord, announcer and company representative
  through `user_capabilities`.
- **Membership is global.** A Gold user is Gold in every eligible activity; an
  Ultra user is Ultra everywhere. Upgrades replace the global membership
  (including Normal → Ultra and Gold → Ultra).
- **One unified dashboard.** Every activity is reachable from it.
- **Category taxonomy has one authoritative source:** the `category_hierarchy`
  table. The frontend `PUBLIC_CATEGORY_SLUGS` list is display order only.
- **Location directory has one authoritative source:** the
  `location_hierarchy` table (2,449 canonical nodes, migration 080).
- **Validation lives on the server.** Frontend validation is a convenience only;
  every rule enforced in the UI must also be enforced by the backend.
- **Business rules are centrally configurable.** No hardcoded prices, limits, or
  tier thresholds — read them from the DB/config (`membership_plans`,
  `platform_settings`, `provider_configs`).
- **Environment separation:** development, staging and production never share
  secrets, databases or `.env` files. Development-only features
  (`DevMode`, payment simulator, OTP console) must be off by default and never
  enabled in production.

## Engineering standards

- SOLID, DRY, KISS, YAGNI. High cohesion, low coupling. One file per component,
  hook, service, repository or utility.
- Files over ~150 lines are a smell: split. Functions 20–40 lines, single
  responsibility.
- Explicit TypeScript types; never `any`. Strong Go typing; no `interface{}`
  where a concrete type exists.
- Names: verbs for functions, predicates for booleans (`isActive`), plurals for
  arrays. No `data`, `item`, `temp`, `result`, `obj`.
- Never hand-roll an HTML escaper; use the framework's own escaping (JSX, or
  DOMPurify where raw HTML is unavoidable).
- Two sources of truth for the same concept are a bug. Delete the duplicate
  rather than syncing it.

## Repository layout

- `backend/` — Go 1.26, Fiber v2, pgx/v5, optional Redis 7.
  - `cmd/api` — HTTP server, single route table in `cmd/api/routes.go`.
  - `cmd/seed` — master-data verification/seeding (`internal/database/seed.go`).
  - `internal/handler` — HTTP layer; `internal/service` — business rules;
    `internal/repository` — SQL; `internal/database` — pool + migrations;
    `internal/config` — env config; `internal/middleware`, `internal/security`,
    `internal/payment`, `internal/models`, `pkg/constants`, `pkg/validations`.
- `frontend/` — Next.js 16 App Router, React 19, TypeScript 5, Tailwind 3.
  - `src/lib/api` — typed API client; BFF proxy at `/api/backend/[...path]`.
  - `src/context/AuthContext.tsx`, `src/lib/constants.ts`, `src/lib/taxonomy.ts`.
- `docs/` — product and engineering documentation; master index at
  `docs/HUNTIQ_SYSTEM_DOCUMENTATION/00_MASTER_INDEX.md`.
- `.ai/` — living project memory: `PROJECT_CONTEXT.md`, `CURRENT_PROGRESS.md`,
  `KNOWN_ISSUES.md`, `BUSINESS_RULES.md`, `DATABASE.md`, `ARCHITECTURE.md`,
  `DECISIONS.md`.

## Database & migrations

- Migrations live flat in `backend/internal/database/migrations/` and are
  discovered by an `os.ReadDir` on that directory only.
- Filenames must match `^[0-9]{3}_[a-z0-9_]+\.sql$`, numbered sequentially with no
  gaps, and **must never be renamed or reordered**: the ledger
  (`schema_migrations`) stores bare filenames.
- Never move migration files into sub-directories without simultaneously
  changing the runner to walk recursively and preserving every filename.
- Every migration must be safe to apply on an existing installation (idempotent
  guards: `IF NOT EXISTS`, `ON CONFLICT`, `DO $$ IF EXISTS ...`).
- Apply and verify with the real runner:
  `go build -o /tmp/huntiq-api ./cmd/api && /tmp/huntiq-api -migrate-only`.
- Seeds must never overwrite administrator-managed data.

## Verification checklist (run before claiming anything works)

```bash
# backend
cd backend && go build ./... && go vet ./... && go test ./...
# migrations from zero
createdb huntiq_audit && /tmp/huntiq-api -migrate-only
# frontend
cd frontend && npx tsc --noEmit && npm run build
```

Report results truthfully: a failing suite is a failure, and an unrun check is
not a pass.

## Working style

- Read the code before changing it. Never guess a signature or an import path.
- One focused change at a time, verified before the next.
- Preserve working functionality and existing valid data.
- Smallest practical, clean, maintainable implementation.
- Record every non-obvious decision in `.ai/DECISIONS.md` and keep
  `.ai/CURRENT_PROGRESS.md` and `.ai/KNOWN_ISSUES.md` current.
