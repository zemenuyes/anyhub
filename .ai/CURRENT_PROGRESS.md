# HUNTIQ — Current Progress

## Session state (this pass)

Baseline at start of pass:

- `go build ./...` = 0, `go vet ./...` = 0, `go test ./...` = PASS (prior pass).
- Frontend `tsc --noEmit` = 1 real error (`Cannot find name 'X'` in `Header.tsx`).

### Changes applied this pass

**Backend**

1. `internal/service/product_service.go`
   - Fixed the listing-description cap: `max_description_length` was read with a default of **20**
     and then clamped to 20 in both `CreateForSeller` and `UpdateForSeller`. Now uses
     `constants.DefaultMaxDescriptionLength` (5000) with no clamp.
   - `maxImagesForTier` ULTRA branch kept the `normal_max_images` key as its fallback. Now uses
     `constants.SettingUltraMaxImages` / `constants.DefaultUltraMax` (35).
   - `loadFeeSettings` now also reads `ultra_startup_fee` and `ultra_weekly_increment`.
2. `pkg/constants/fees.go` — added `ultra_startup_fee` (0.75), `ultra_weekly_increment` (0.05),
   `ultra_max_images` (35), `ultra_max_locations` (25) + matching `DefaultUltra*` constants.
3. `pkg/constants/images.go` — added `DefaultUltraMax = 35`.
4. `internal/service/fee_service.go` — `DefaultFeeSettings` now uses the ULTRA constants (was
   hard-coded 0.75 / 0.05 literals).
5. `internal/handler/admin_finance_handler.go` — registered the new ULTRA keys in
   `validSettingKeys`, in the finance-restricted key lists, and in `GetPublicPaymentSettings`.
6. `internal/service/admin_service.go` — added the ULTRA keys to `settingNumericKeys`.

**Frontend** 7. `src/components/layout/Header.tsx` — imported the missing `X` icon (typecheck error). 8. `src/lib/constants/validation.ts` — `UserTier` now includes `ultra`; added
`TIER_MAX_IMAGES_FALLBACK` / `TIER_MAX_LOCATIONS_FALLBACK` and the data-driven
`ETHIOPIAN_CARRIERS` table (mirrors backend); restored `EMAIL_PATTERN` and phone patterns. 9. `src/lib/validations/common.ts` — phone validation is carrier-table driven (Safaricom currently
disabled, one-line to enable); `isValidEmail` is a real regex check instead of `return true`. 10. `src/lib/validations/location.ts` — rewritten: city-level rule (canonical
`location_hierarchy_id` or city/region name), coordinate-pair + bounds validation, legacy
zone/subcity/woreda remain optional but are length-checked. 11. `src/lib/validations/image.ts` — added `validateImageFile(file, maxSizeMB)` (MIME/extension,
empty-file and size checks) alongside the URL validators. 12. `src/lib/validations/index.ts` — exports `validateImageFile`. 13. `src/lib/constants/fees.ts` — `DEFAULT_TIER_FEE_PARAMS` now mirrors the backend defaults
(normal 1.0/0.5, gold 0.5/0.25, premium 0.25/0.1, ultra 0.75/0.05; previously 2.0/0.25 …). 14. `src/hooks/usePaymentSettings.ts` — added the ULTRA settings fields and corrected the
`referral_commission_rate` fallback to 1.2 (was 2). 15. `src/lib/discovery-search.mjs` + `discovery-search.d.ts` replaced by one typed
`src/lib/discovery-search.ts`; the 4 importers updated; both old files deleted. 16. `src/lib/errors-generated.ts` deleted (zero importers; duplicate error module). 17. `src/lib/taxonomy.ts` + `src/app/products/page.tsx` — new `orderRootCategories()` helper: the
DB taxonomy is authoritative for which root categories exist, `PUBLIC_CATEGORY_SLUGS` is only
a preferred display order (new DB roots are no longer silently dropped). 18. `next.config.js` — production-safe: `BACKEND_URL` is required in production (no localhost
fallback), LAN/`10.129.209.126` origins removed (opt-in via `NEXT_PUBLIC_DEV_LAN_HOSTS`),
`dangerouslyAllowLocalIP` only outside production, Vercel routing preserved.

**Deployment** 19. `backend/Dockerfile` — builder image bumped to `golang:1.26-alpine` (go.mod requires 1.26);
runtime runs as a non-root `huntiq` user. 20. `run.sh` — no longer hard-codes `/usr/lib/postgresql/18/bin/postgres` (discovers any installed
version, honours `POSTGRES_BIN`); default DB name corrected from `hulubedej_db` to `huntiq`. 21. `render.yaml` — Render Docker blueprint for the Go API (Neon DB env vars, health check). 22. `docker-compose.prod.yml` + `Caddyfile` — self-hosted production stack with TLS proxy.

### Verification state

- `go build ./...` = 0
- `go vet ./...` = 0
- `go test ./...` = see `.ai/KNOWN_ISSUES.md` (recorded after the run)
- frontend `tsc --noEmit` = re-run after the lib changes (recorded below)

### Next recommended task

- Run the frontend production build (`npm run build`) and the backend test suite again.
- Add a `frontend/tests/` directory with node:test coverage for `discovery-search.ts` and the
  validators (`npm test` currently points at a missing `tests/` folder).
- Audit the duplicated admin route trees (`app/admin/*` vs `app/admin/operations|platform|…`)
  and consolidate the six console entrypoints into a single Super Administration landing page.

### ULTRA tier sweep (frontend)

`ultra` was missing from tier gates across the app. Fixed:

- `app/seller/products/page.tsx` — the "max images/product" subtitle treated ultra as Normal (2).
- `components/seller/ImageUploader.tsx` — `isPrivileged` and `tierMaxImages` excluded ultra, so an
  ultra seller was capped at `normal_max_images`; now uses `settings.ultra_max_images`.
- `components/seller/ProductForm.tsx` — three bugs:
  - `sellerTier` was only accepted from `['normal','gold','premium']`, so an ultra account stayed
    `'normal'` and got the Normal quota / lost the merchant link panel.
  - the description cap was `isAnnouncement ? 500 : 20` (the same 20-char truncation the backend
    had). Replaced with `MAX_PRODUCT_DESCRIPTION_LENGTH` (5000).
  - `canIncludeExternalLinks` excluded ultra.
- `app/seller/analytics/page.tsx` — `tier !== 'premium'` locked ultra sellers out of analytics.
- `app/seller/dashboard/page.tsx` — order requests were only fetched for gold/premium.
- `app/buyer/profile/page.tsx` — the "Upgrade" CTA showed to ultra buyers.
- `components/public/ProductCard.tsx`, `RentalProductCard.tsx` — tier badges/labels now render
  Ultra (emerald) and `required_buyer_tier: 'ultra'` no longer shows as "Premium".
- `components/public/ImageGallery.tsx` — the locked-image overlay now has an Ultra branch
  (emerald gradient + `tier_locked_ultra`).
- `components/admin/modules/OperationsSellersPage.tsx` — tier filter union, filter button, and
  tier badge (emerald) now include ultra.
- `lib/api/payment.ts` `UpgradeKYCRequirements.target_tier` and `lib/api/seller.ts`
  `sellerRequestUpgrade.requested_tier` widened to include `'ultra'`.

Known remaining ULTRA gaps (not yet fixed):

- `app/seller/dashboard/page.tsx` sets `ultra` upgrade price to a hard-coded `7500`; there is no
  `ultra_upgrade_price` setting exposed yet (backend settings need an `ultra_upgrade_price` key
  registered like the others before this can be driven from the DB).
- `components/admin/modules/PlatformPremiumUsersPage.tsx:111` checks only premium.
- `components/public/ProductAttributes.tsx:174` labels anything non-gold as Premium.
- `components/public/ProductCard.tsx` / `RentalProductCard.tsx` Trending badge still treats any
  tier as trending (logic OK but ultra styling not differentiated).

---

## Session — Phase 1 (database) audit & correction — verified

Environment: Go 1.27.5 installed at `$HOME/.local/go` (no root); PostgreSQL 18.7
local; audit database `huntiq_audit` created from zero.

### Verified results

- `go build ./...` — PASS
- `go vet ./...` — PASS
- `go test ./...` — PASS (`TEST_EXIT=0`; all packages with tests `ok`)
- Migrations from zero: **001 … 081 all apply cleanly** with the real runner
  (`/tmp/huntiq-api -migrate-only`, `EXIT=0`).
- Schema after migrations: 72 base tables, 21 views, 124 FK, 84 unique,
  98 check, 378 indexes, 2,449 `location_hierarchy` rows,
  34 `category_hierarchy` rows (fresh-install foundation).

### Changes made

1. `backend/internal/config/config.go` — libpq value quoting in `DSN()`,
   empty password omitted (fixed silent connection to the wrong database).
2. `backend/internal/database/migrations/080_location_directory_seed.sql` —
   `merchant_branches` cleanup guarded on table/column existence.
3. `backend/internal/database/migrations/081_category_foundation_seed.sql` —
   new: canonical 34-root category foundation, only applied when
   `category_hierarchy` is empty.
4. Docs: `AGENTS.md`, `.ai/DATABASE.md`, `.ai/DECISIONS.md` created.

### Next session should start with

- Phase 2 (backend engineering): review `cmd/api/routes.go` route table, handler
  → service → repository boundaries, duplicated logic, and `any`-style weak
  typing; confirm `locations` legacy table is unused.
- Phase 3 (security/env): audit `.env` handling, cookie/token settings,
  `DevMode` defaults, payment simulator gating, CORS, rate limiting.
- Phase 4 (frontend): `npx tsc --noEmit` and `npm run build`; remove any
  remaining hardcoded taxonomy or duplicated constant lists.

---

## Session — Phase 1 follow-up: database consistency fixes (static audit)

Environment note: this machine has no Go toolchain and no PostgreSQL server
(`go` not on PATH, `psql`/docker daemon unavailable), so the changes below were
verified by reading the migration/SQL text and cross-checking the Go/TS callers.
`go build/vet/test`, `tsc` and a fresh migration replay were **not** executed.

### Defects fixed

1. **`classification_concepts` compatibility view was read-only** while
   `repository/classification_repo.go` `CreateConcept` / `UpdateConcept`
   (`POST /admin/classification/concepts`, `PUT /admin/classification/concepts/:id`)
   wrote to it → PostgreSQL "cannot insert into view".
   Fix: migration `082` adds `INSTEAD OF INSERT` / `INSTEAD OF UPDATE` triggers
   that persist the canonical `category_hierarchy` row.

2. **`category_hierarchy.status` casing** — default `'active'` vs the engine's
   `status = 'ACTIVE'` filter (the concepts view projects the raw column), so
   concept search matched nothing. Migration `082` normalises data + default.

3. **Migration `059` discarded the canonical taxonomy on a fresh database** (its
   `_v2_taxonomy_sync` temp table was only used for `UPDATE`s; a new install kept
   the 34 roots from `081`). Patched: level-ordered
   `INSERT … ON CONFLICT DO NOTHING` + parent guard + `setval()` resync.

4. **Public location endpoints read the dead legacy `locations` table**
   (`/locations/regions|zones|subcities|woredas|search` → empty results while
   `location_hierarchy` holds 2,449 nodes). Migration `082` adds the
   `locations_flat` view and `repository/location_repo.go` now reads it.

5. **Fabricated `schema_migrations` rows** ('074'..'077') written by migrations
   060–063: inserts removed; `082` deletes the stray rows.

6. **Frontend↔backend classification API contract** — 4 client methods pointed at
   routes that do not exist: `checkDuplicateConcepts` (now
   `POST /admin/classification/concepts/check-duplicates`),
   `adminAnalyzeImpact` (`/admin/classification/impact-analysis`),
   `adminSaveAttributeRule` (`/admin/classification/placements/:id/attributes`),
   `adminDeleteAttributeRule` (`/admin/classification/attribute-rules/:id`).

### Files touched

- `backend/internal/database/migrations/059_canonical_taxonomy_restructure_and_i18n.sql`
- `backend/internal/database/migrations/082_category_location_consistency.sql` (new)
- `backend/internal/database/migrations/060..063_*.sql` (ledger inserts removed)
- `backend/internal/repository/location_repo.go`
- `frontend/src/lib/api/classification.ts`
- `.ai/DECISIONS.md`, `.ai/KNOWN_ISSUES.md`, `.ai/DATABASE.md`

### Next

- Run `go build ./... && go vet ./... && go test ./...` and replay the migrations
  against a fresh database on a machine that has Go + PostgreSQL.
- Continue the backend route-by-route authz review and frontend validation pass.

---

## Session — static audit of migrations 065–075, migration 083 (no DB run)

Verification was static only: no PostgreSQL server and no Go toolchain on this
device, so nothing was executed. Everything was validated by reading the SQL and
cross-checking the Go callers.

### Static inventory (recommended counts)

- 83 migration files (`001` … `083`).
- 128 `CREATE TABLE` names across all migrations; 58 dropped by the 060
  consolidation plus earlier drops → **72 live base tables** after 082
  (matches the count from the last real replay), **22 views**.
- After 083: **71 base tables** if the dead empty `payment_provider_reference_claims`
  is dropped by 083 (72 otherwise). Per-migration live contribution table is in
  `.ai/DATABASE.md`.

### Changes

- New `backend/internal/database/migrations/083_schema_normalization_and_integrity.sql`
  1. `profit_by_seller_tier` includes the `ultra` seller tier (missing since 052) and
     normalises tier keys.
  2. `admin_profit_summary` reads live `platform_settings.broker_fee_rate` /
     `referral_commission_rate` instead of the literals `2.0` / `'1.2'`.
  3. Drops redundant partial indexes `idx_user_refresh_tokens_user`,
     `idx_admin_sessions_user` (exact prefixes of the 068 compound indexes).
  4. Drops `payment_provider_reference_claims` when empty (unreferenced, superseded by 076).
  5. Validates `products_coordinate_pair_check` (069 `NOT VALID`) when data allows.
  6. `order_request_status_history.order_request_id` FK → `ON DELETE CASCADE`.
  7. `BEFORE INSERT` triggers keep the duplicated `order_id` columns of
     `payment_simulator_decisions` (074) and `payment_verification_cases` (076)
     consistent with `payment_orders.order_id`.
  8. Drops the invalid `0` defaults on `order_requests.product_id` / `seller_id`.
- Docs: `.ai/DATABASE.md` (current status header + static inventory + 083 table),
  `.ai/DECISIONS.md` (D-011..D-014), `.ai/KNOWN_ISSUES.md` (083 fix table and
  open items).

### Static validation performed

- Filename matches `^[0-9]{3}_[a-z0-9_]+\.sql$`; prefix 083 follows 082 with no gap.
- Runner `IsNonTransactionalStatement`: no `CONCURRENTLY`, `VACUUM`, `CLUSTER … USING`,
  `ALTER TYPE … ADD VALUE` — so 083 runs inside the normal transaction path.
- Runner `ValidateMigrationSQL` for prefix ≥ 71: no `CREATE TABLE` without
  `IF NOT EXISTS`; the only `DROP TABLE` has `IF EXISTS` and is guarded by a
  row-count check.
- All referenced objects/columns verified against the migrations that create
  them (`payment_orders(order_id)` UNIQUE, `platform_settings(key, value)`,
  `upgrade_requests(requested_tier)`, `products(latitude, longitude)`,
  `order_requests(id, product_id, seller_id)`).
- View output columns keep the same names, order and types as 065 so
  `AdminRepo.ProfitSummary` / `ProfitByTier` `SELECT *` scans still match.

### Next (needs a machine with PostgreSQL + Go)

- Run `go build ./... && go vet ./... && go test ./...` and replay migrations
  from zero to confirm 083 applies and object counts match the estimate.
