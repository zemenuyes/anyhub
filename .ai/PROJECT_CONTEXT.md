# HUNTIQ — Project Context

## What the system is
HUNTIQ is an Ethiopian horizontal brokerage & marketing platform: one account identity, one global
membership (Normal, Gold, Premium, Ultra) and three listing modes (For Sale, For Rent,
Announce/Information). Buyers, sellers, landlords, announcers and company representatives are
*capabilities* on the same account — never separate identities.

## Stack (verified in repo)
| Layer | Tech | Notes |
|---|---|---|
| Backend | Go (`go.mod` → `go 1.26.0`), Fiber v2, pgx v5, JWT, WebAuthn | REST API under `/api`, entrypoint `backend/cmd/api` |
| Frontend | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind 3 | `frontend/src/app` routes; BFF route `/api/backend/[...path]` proxies to Go |
| Database | PostgreSQL 16 (`docker-compose.yml`), 80 SQL migrations (`backend/internal/database/migrations`) | `migrate.go` applies versioned migrations; last checked-in 080 |
| Cache | Redis 7 (optional; `internal/cache`) | Graceful when unconfigured |

## Key directories
- `backend/cmd/api/routes.go` — the single route table (grouped, middleware-wrapped).
- `backend/internal/handler` — HTTP handlers (thin); business rules live in `internal/service`.
- `backend/internal/service` — services: `product_service`, `payment_service`, `auth_service`,
  `entitlement_service`, `fee_service`, `admin_service`, `contact_privacy_service`, `ultra_service`, …
- `backend/internal/repository` — SQL access (pgx). `backend/internal/database` — migrations + seed.
- `backend/pkg/constants` — tier hierarchy (`TierRank`, `MeetsRequiredTier`), fee + image defaults.
- `backend/pkg/validations` — phone/OTP/password validators (carrier table driven).
- `frontend/src/lib/api` — typed API clients; `frontend/src/context/AuthContext.tsx` — unified session.
- `frontend/src/lib/constants` — tier/validation/fee fallbacks (must mirror backend constants).

## Authoritative sources of truth
- **Categories**: `category_hierarchy` table (`CategoryHierarchyRepo`). `PUBLIC_CATEGORY_SLUGS` in
  `frontend/src/lib/taxonomy.ts` is only a preferred *display order* — the DB decides what exists.
- **Locations**: canonical `location_hierarchy`; user-facing unit = city. Legacy
  `region/zone/subcity/woreda` remain accepted for back-compat.
- **Membership tiers**: `users.membership_tier` + `membership_plans`/`membership_entitlements`.
  `ultra` is a first-class tier everywhere (backend constants + entitlement service).
- **Fees / quotas**: `platform_settings` rows (admin-editable). Code constants are documented
  fallbacks only; the admin API allow-list (`admin_finance_handler.go validSettingKeys`,
  `admin_service.go settingNumericKeys`) governs what admin can change.

## Conventions
- Never trust a client-provided membership tier; backend resolves tier from the account.
- Money: ETB, float64 with 2-dp rounding; percentages stored as numbers (2.0 = 2%).
- Errors: sentinel errors compared with `errors.Is` (no `err.Error() == "..."` string compares).
- No emoji as functional UI icons; use lucide icons.
- Frontend TS must pass `tsc --noEmit`; backend `go build ./... && go vet ./... && go test ./...`.

## Environment
- `backend/.env` for local dev (`DB_*`, `JWT_SECRET`, `OTP_ENCRYPT_KEY`, `ALLOW_ORIGIN`,
  `FRONTEND_URL`, `APP_BASE_URL`, `UPLOAD_DIR`, `MAX_UPLOAD_MB`).
- Production: Render Docker (`render.yaml`) + Neon PostgreSQL + Vercel frontend
  (`next.config.js` reads `BACKEND_URL` / `NEXT_PUBLIC_BACKEND_HOST`).
