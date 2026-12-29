# HUNTIQ — Known Issues (open items after this audit pass)

## Fixed this pass (for reference)

- Listing description was capped at 20 characters by the backend (`product_service.go`) and again by
  the frontend form (`ProductForm.tsx`); now 5000 (`max_description_length`).
- ULTRA image quota fell back to `normal_max_images` in the backend and in 3 frontend places.
- ULTRA excluded from seller analytics, orders fetch, external-links panel, admin tier filter,
  upgrade KYC types, image-lock overlay and card badges.
- `frontend/src/lib/validations/common.ts` `isValidEmail` always returned `true`.
- `frontend/src/lib/constants/fees.ts` fallback fees disagreed with the backend defaults
  (normal 2.0% vs 1.0%) and `usePaymentSettings` used 2% for `referral_commission_rate` (1.2% is correct).
- Dead code removed: `errors-generated.ts`, `discovery-search.mjs` + `.d.ts` (replaced by
  `discovery-search.ts`), hard-coded Postgres 18 path and `hulubedej_db` default in `run.sh`.
- `backend/Dockerfile` used `golang:1.24` while `go.mod` requires 1.26 — Docker build could not work.

## Still open — high value

1. **`ultra_upgrade_price` is hard-coded to 7500** in `app/seller/dashboard/page.tsx`.
   Needs a `platform_settings` key registered in `admin_finance_handler.go` / `fee_service.go` /
   `admin_service.go` and exposed through `/payments/pricing` or `/payments/public-settings`.
2. **`frontend/tests/` directory does not exist** although `npm test` runs
   `node --test tests/**/*.test.mjs`. Add tests for `discovery-search.ts` and the validators.
3. **Admin console duplication** — `app/admin/*` (31 pages) plus six top-level `*-console` route
   trees (`executive-console`, `moderation-console`, `operations-console`, `platform-console`,
   `security-console`, `support-console`). Needs a consolidation plan: one Super-Admin entry point,
   consoles as sub-sections, no duplicated pages.
4. **`components/public/ProductAttributes.tsx:174`** and
   **`components/admin/modules/PlatformPremiumUsersPage.tsx:111`** still treat non-gold as Premium.
5. **`components/public/HomeBannerHero.tsx`** `INTENTS` maps `rent` → `intent_sell` and
   `announce` → `intent_service`; the labels do not match the selected activity. Also uses emoji as
   button icons (should be lucide icons).
6. **`lib/constants/styles.ts`** duplicates `INPUT_CLS`/`INPUT_CLS_LIGHT`/`INPUT_CLS_DARK` and has
   6 consumers — decide whether to fold them into `SELECT_CLS`/`LABEL_CLS` or delete.
7. **`lib/utils/imageUrl.ts`** `resolveImageUrl` rewrites any URL containing `:8080/uploads/`
   (dev port hard-coded) and `isUnoptimized` always returns `false`.
8. **`lib/classificationSystems.ts`** — the user asked for a review of the "joking" wording in the
   system descriptions/labels; needs a copy pass.
9. **AI surface** — `internal/ai/python` script workflow and frontend AI error handling were not
   audited this pass.
10. **`next.config.js`** now requires `BACKEND_URL` in production; deployment docs must mention it
    (added to `render.yaml` and `docker-compose.prod.yml`).

## Verification commands

Backend:

```
cd backend && go build ./... && go vet ./... && go test ./...
```

Frontend:

```
cd frontend && node node_modules/typescript/bin/tsc --noEmit --pretty false
```

## (`npx tsc` resolves to a stub in this environment.)

## Issues newly identified — Phase 1 database audit (verified by reproduction)

1. **[FIXED] `config.DSN()` silently connected to the wrong database when
   `DB_PASSWORD` was empty.** libpq keyword parsing absorbed `dbname=<name>` as
   the password; the app then connected to the default `postgres` database,
   where a legacy golang-migrate `schema_migrations(version, dirty)` table
   caused `column "applied_at" does not exist`. Fixed by quoting DSN values and
   omitting an empty password.
2. **[FIXED] Migration 080 broke every fresh install.** It ran
   `UPDATE merchant_branches …` although no migration creates that table
   (`ERROR: relation "merchant_branches" does not exist`). Guarded with
   `to_regclass`.
3. **[FIXED] Fresh installs had zero categories.** The 20k-node classification
   dataset was removed from the repo and `VerifyOrSeed` only logs that it
   skipped seeding, leaving `category_hierarchy` empty. Migration 081 seeds the
   34 canonical roots when the table is empty.
4. **[OPEN] Category tree has no children after a fresh install.** Sub-categories
   must be created by a category administrator through the admin console.
5. **[OPEN] Migrations 060–063 pre-write ledger rows for versions 074–077**
   (`INSERT INTO schema_migrations (version) VALUES ('074') …`). This is a
   latent ledger-integrity problem on any older installation: those four
   migrations can be marked applied without having run. Review before trusting
   `schema_migrations` on pre-existing databases.
6. **[OPEN] Legacy `locations` table is empty** while `location_hierarchy` has
   the 2,449 canonical nodes. Verify no live query still reads `locations`.
7. **[OPEN] `admin_permissions_orphan_audit`** appears to be a one-off audit
   artefact table; confirm nothing reads it and drop it.
8. **[OPEN, pre-existing] A git remote URL contains an embedded token.** Rotate
   the credential and remove it from the remote URL.

---

## Issues found and fixed in the phase-1 follow-up pass (database focus)

1. **[FIXED] `classification_concepts` is a read-only compatibility view, yet
   `internal/repository/classification_repo.go` `CREATE`/`UPDATE`s it**
   (`CreateConcept`, `UpdateConcept` → `POST /admin/classification/concepts`,
   `PUT /admin/classification/concepts/:id` returned 500 "cannot insert into
   view"). Migration 082 adds INSTEAD OF INSERT/UPDATE triggers that write the
   canonical `category_hierarchy` row (same pattern as `classification_placements`).

2. **[FIXED] `category_hierarchy.status` defaulted to lowercase `'active'` while
   the classification engine filters `status = 'ACTIVE'`.** The concepts view
   projects the raw column, so `SearchConcepts` / `SearchUniversal` returned zero
   rows. Migration 082 upper-cases the data and the default.

3. **[FIXED] Migration 059 discarded the whole canonical taxonomy on a fresh
   database.** It loaded ~20,528 nodes into a TEMP table and only UPDATEd rows
   that already exist, so a brand-new install kept only the 34 roots from 081.
   Added a level-ordered, ON CONFLICT DO NOTHING insert (with parent guard and
   sequence resync) in 059.

4. **[FIXED] Legacy `locations` table is dead but read by the public location
   endpoints.** `/locations/{regions,zones,subcities,woredas,search}` (used by
   `components/public/LocationSelector.tsx`) query the flat `locations` table,
   which no migration populates — the 2,449 canonical nodes live in
   `location_hierarchy`. Migration 082 adds the `locations_flat` projection and
   `location_repo.go` now reads it.

5. **[FIXED] Fabricated `schema_migrations` rows ('074'..'077')** inserted by
   migrations 060–063. Inserts removed and 082 deletes the rows.

### Still open (not verified / out of this pass)

- `ultra_upgrade_price` still hard-coded in `app/seller/dashboard/page.tsx`.
- Admin console duplication (`app/admin/*` + six `*-console` trees).
- `ProductAttributes.tsx` / `PlatformPremiumUsersPage.tsx` tier badge logic.
- Legacy `/admin/locations` CRUD still writes the `locations` table (dead for
  the public UI); only `/admin/location-hierarchy` is authoritative.
- `seller_repo.go:567` writes `users.tier` alone on a legacy seller upgrade request
  — a per-activity tier write that contradicts the global-membership rule.
- Verification here was static only: no Go toolchain and no PostgreSQL server were
  available in this environment, so `go build/vet/test` and a migration replay
  were **not** run for these edits.

---

## Issues found and fixed — static audit of migrations 065–075 (migration 083)

Verification method: static SQL read + Go caller cross-check only. No PostgreSQL
server and no Go toolchain were available; nothing below was run.

### Fixed in 083_schema_normalization_and_integrity.sql

| #   | Issue                                                                                                                                                                                                                                                                                             | Fix                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Ultra sellers were missing from `profit_by_seller_tier`** (065). The `tiers` CTE lists only `normal, gold, premium`; 052 added the `ultra` seller tier, and `u.tier` groups for ultra sellers had no matching tier row, so their fees and volumes were dropped from the admin profit breakdown. | View rebuilt with `normal, gold, premium, ultra`; tier keys lower/trimmed (`LOWER(COALESCE(u.tier::text,'normal'))`, `LOWER(BTRIM(COALESCE(NULLIF(requested_tier,''),'gold')))`). |
| 2   | **`admin_profit_summary` hard-coded `broker_fee_pct = 2.0` and `referral_commission_rate = '1.2'`** (065) while `platform_settings.broker_fee_rate` / `referral_commission_rate` are the authority used by `fee_service.go`. Admin profit analytics ignored the live fee configuration.           | Both columns now read `platform_settings` (regex-guarded numeric cast for `broker_fee_rate`, `1.2` / `2.0` as fallback). Column names/order/types unchanged.                      |
| 3   | **Redundant partial indexes** (068): `idx_user_refresh_tokens_user` and `idx_admin_sessions_user` have the same predicate as, and are exact prefixes of, the new `(user_id, auth_session_id_hash)` indexes.                                                                                       | Dropped.                                                                                                                                                                          |
| 4   | **`payment_provider_reference_claims` is dead** (065) — zero references in Go code; 076 superseded it with `payment_manual_reference_claims`.                                                                                                                                                     | Dropped only when empty.                                                                                                                                                          |
| 5   | **`products_coordinate_pair_check` was added `NOT VALID` and never validated** (069), so the constraint only guarded new rows.                                                                                                                                                                    | Validated when no row has half a coordinate pair.                                                                                                                                 |
| 6   | **`order_request_status_history.order_request_id` used `ON DELETE SET NULL`** (065). Deleting a listing cascades to `order_requests` (022) and leaves history rows pointing at nothing.                                                                                                           | FK switched to `ON DELETE CASCADE`.                                                                                                                                               |
| 7   | **Duplicated `order_id` column** in `payment_simulator_decisions` (074) and `payment_verification_cases` (076): `order_id` is functionally dependent on `payment_order_id` (`payment_orders.order_id` is UNIQUE) but nothing enforced they match.                                                 | `BEFORE INSERT` trigger `enforce_payment_order_reference_match` rejects a mismatching pair (columns kept — additive policy, code reads them).                                     |
| 8   | **`order_requests.product_id` / `seller_id` defaulted to `0`** (022) while they are NOT NULL FKs to `products(id)` / `users(id)`; id `0` cannot exist, so the default is invalid data.                                                                                                            | Defaults dropped; the columns remain NOT NULL.                                                                                                                                    |

### Open, not fixed (documented in .ai/DATABASE.md)

- `order_requests` still carries both `buyer_message` and `message` text columns.
- `products.price` still has `DEFAULT 0` which conflicts with `products_price_check (price > 0)`; after 077 `price IS NULL` is also allowed, so the check no longer forces a price for sale/rent listings.
- `admin_permissions_orphan_audit` (070) unused by code but retained as the only archive of the grants 070 deleted.
- `locations` legacy table still written by `/admin/locations` CRUD; public reads already moved to `locations_flat` (082).
- 074/076 `order_id` duplicated columns are guarded by trigger, not normalized away; backfill of any pre-existing mismatches was not done.
- Static check only: `go build/vet/test`, `tsc`, and a fresh migration replay were **not** run on this device.
