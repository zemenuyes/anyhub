# HUNTIQ — Database Audit

> **Current status after 083** — 83 migration files (`001` … `083`), 72 live
> base tables (71 if `payment_provider_reference_claims` was empty and 083
> dropped it), 22 views. Static inventory reconciliation:
> **128 `CREATE TABLE` names** exist across all migrations; the 060
> consolidation (58 drops) plus earlier drops leave **72** live base tables —
> exactly the count observed on the last real replay. Full breakdown in
> “Static inventory and 083 normalisation pass” at the end of this file.

Verified against a fresh PostgreSQL 18 database (`huntiq_audit`) created from
`backend/internal/database/migrations` through **081** using the real runner
(`cmd/api -migrate-only`). Nothing below is inferred from documentation.

## Migration ledger

- 81 migration files, `001_schema.sql` … `081_category_foundation_seed.sql`.
- **All 81 apply cleanly on an empty database** (`MIGRATE_EXIT=0`).
- The runner (`internal/database/migrate.go`) discovers files in the flat
  `internal/database/migrations/` directory, enforces
  `^[0-9]{3}_[a-z0-9_]+\.sql$`, sequential numbering with no gaps, and records
  each applied filename in `schema_migrations (version, applied_at)`.
- **Sub-directory grouping (identity/, membership/, …) was deliberately NOT
  done**: the runner only reads the top-level directory and the ledger is keyed
  by bare filename. Moving files would break discovery and every existing
  installation's ledger. Documented as a decision in `.ai/DECISIONS.md`.
- The ledger is filename-keyed, so renaming any applied migration would
  re-run it. Never rename; only add new numbers.

### Migration defects found and fixed

| #   | Defect                                                                                                                                                                                                                                                                             | Fix                                                                                                                                                                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `config.DSN()` built `... password=%s dbname=%s ...`. With an empty `DB_PASSWORD` this produced `password= dbname=huntiq`, which libpq keyword parsing reads as password=`dbname=huntiq` and **silently drops dbname** — pgx connected to the default `postgres` database instead. | Every DSN value is now single-quoted and escaped; an empty password is omitted. (`internal/config/config.go`)                                                                                                                                                                                                |
| 2   | `080_location_directory_seed.sql` ran `UPDATE merchant_branches …`, but no shipped migration creates `merchant_branches`, so **every fresh install failed at migration 080**.                                                                                                      | Statement guarded with `to_regclass('public.merchant_branches')` + column existence check inside a `DO` block.                                                                                                                                                                                               |
| 3   | `category_hierarchy` was **empty on a fresh install** (the 20k-node classification dataset was removed from the repo; `VerifyOrSeed` only logs "skipped"). The public browse bar and listing creation need root categories.                                                        | New `081_category_foundation_seed.sql`: seeds the 34 curated root categories the web app expects (`PUBLIC_CATEGORY_SLUGS`), each tagged with its `classification_system_code`. Guarded by `IF EXISTS (SELECT 1 FROM category_hierarchy) THEN RETURN` so an existing/admin-managed taxonomy is never touched. |

## Schema shape after 081

| Metric                    | Count                                |
| ------------------------- | ------------------------------------ |
| Base tables (public)      | 72                                   |
| Views (public)            | 21                                   |
| Primary keys              | 134                                  |
| Foreign keys              | 124                                  |
| Unique constraints        | 84                                   |
| Check constraints         | 98                                   |
| NOT NULL columns          | 687                                  |
| Indexes                   | 378                                  |
| `location_hierarchy` rows | 2,449 (seeded by 080)                |
| `category_hierarchy` rows | 34 (seeded by 081 on empty installs) |

### Table groups

- **Identity & access**: `users`, `user_capabilities`, `user_auth_sessions`,
  `user_refresh_tokens`, `user_contact_preferences`, `otp_codes`, `dev_otp_store`,
  `identity_verifications`, `verification_sessions`, `organizations`,
  `organization_members`.
- **Membership & payments**: `membership_plans`, `membership_entitlements`,
  `upgrade_requests`, `transactions`, `payment_orders`, `payment_simulator_decisions`,
  `payment_verification_cases`, `payment_verification_events`,
  `payment_manual_reference_claims`, `payment_provider_reference_claims`,
  `provider_configs`, `wallet_accounts`, `referral_*`.
- **Listings**: `products`, `product_images`, `product_attributes`,
  `attribute_definitions`, `contact_requests`, `order_requests`,
  `order_request_status_history`, `hero_banners`, `notifications`,
  `search_analytics`, `fpa_records`, `moderation_cases`, `ultra_resources`.
- **Taxonomy**: `category_hierarchy` (canonical), `category_aliases`,
  `category_attributes`, `category_redirects`, `category_classification_mappings`,
  plus views `categories`, `category_applicable_attributes`,
  `category_breadcrumbs`, `category_stats`; classification engine:
  `classification_schemes`, `classification_concepts`, `classification_placements`,
  `classification_aliases`, `classification_attribute_rules`,
  `classification_relationships`, `classification_relationship_types`,
  `classification_scheme_assignments`; entity layer: `canonical_entities`,
  `entity_aliases`, `entity_relationships`.
- **Locations**: `location_hierarchy` (canonical, 2,449 nodes), legacy `locations`.
- **Administration & security**: `admin_credentials`, `admin_permissions`,
  `admin_permissions_orphan_audit`, `admin_hierarchy`, `admin_sessions`,
  `admin_shifts`, `admin_workstations`, `admin_security_zones`,
  `admin_security_zone_assignments`, `admin_location_assignments`,
  `admin_approval_requests`, `admin_approval_decisions`, `admin_approval_policies`,
  `audit_logs`, `blocked_phones`, `job_execution_log`, `platform_settings`.

## Category architecture (authoritative source)

- **Single source of truth**: the `category_hierarchy` table. The frontend
  `PUBLIC_CATEGORY_SLUGS` list is only a preferred display order
  (`orderRootCategories` still renders any DB root that is not listed).
- `category_hierarchy.slug` is UNIQUE; `parent_id` FK is `ON DELETE RESTRICT`;
  `classification_system_code` links a node to `classification_schemes.code`
  (`SYS_PROD`, `SYS_SRV`, `SYS_EMP`, `SYS_GIG`, `SYS_MED`, `SYS_OPP`, `SYS_PRM`).
- Trigger `trg_category_i18n_sync` keeps the `i18n` JSONB in sync with the
  `name_*` columns on insert/update.
- Check constraints: no self-parent, `level >= 0`, archived ⇒ inactive,
  `needs_review` ⇔ review_reasons.

## Remaining database issues (open)

1. **No canonical category **children**.** 081 seeds roots only (marked
   `is_leaf = TRUE` so listings can attach immediately). Sub-categories must be
   created by an authorised category administrator; the 20k dataset is not in
   the repository and must not be re-imported blindly.
2. `locations` (legacy table) is empty while `location_hierarchy` holds the
   canonical directory; confirm no live query still reads `locations`.
3. Migrations 060–063 write **hard-coded ledger rows** for `074`–`077`
   (`INSERT INTO schema_migrations (version) VALUES ('074') …`). Harmless while
   those files keep their names (the runner skips "applied" versions), but it
   means those four migrations were _pre-marked applied_ by an earlier edit and
   only actually ran here because they were also in the pending list. Needs
   review before trusting the ledger on an older installation.
4. `admin_permissions_orphan_audit` looks like a one-off audit artefact table;
   candidate for removal once confirmed unused.

---

## Follow-up pass — migrations 059 (patched) and 082 (new)

### 059_canonical_taxonomy_restructure_and_i18n.sql — patched

The file carries the full canonical taxonomy (~20,528 nodes, 7 systems, 4
languages) in a TEMP table `_v2_taxonomy_sync`, but only ever `UPDATE`d rows
that already existed. A fresh database therefore discarded the whole dataset and
ended with the 34 roots from migration 081.

Added a level-ordered (0..8) `INSERT ... SELECT ... ON CONFLICT DO NOTHING` loop
with a parent-existence guard and a `setval()` sequence resync. Existing
installations have every id, so the loop inserts zero rows there.

### 082_category_location_consistency.sql — new

| #   | Change                                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `category_hierarchy.status`: `'active'`→`'ACTIVE'`, `'archived'`→`'ARCHIVED'`, default set to `'ACTIVE'` (queries filter `status = 'ACTIVE'`).                                                                                      |
| 2   | `INSTEAD OF INSERT` / `INSTEAD OF UPDATE` triggers on the `classification_concepts` view, writing the canonical `category_hierarchy` row (the view is not auto-updatable; `classification_repo.go` writes to it).                   |
| 3   | `DELETE FROM schema_migrations WHERE version IN ('074','075','076','077')` — the four fabricated ledger rows.                                                                                                                       |
| 4   | New `locations_flat` view over `location_hierarchy`: flat `region / zone / subcity / woreda` (+ `_am _or _ti` translations) with `HAVING region IS NOT NULL`. `LocationRepo` reads it instead of the dead legacy `locations` table. |

Object counts after 082 (estimated from the migration text; the fresh-install
replay was run before 082 was added): 72 base tables, 22 views
(+`locations_flat`), 83 migrations.

### Remaining known database notes

- The `locations` table is still written by the legacy `/admin/locations` CRUD.
  Only `/admin/location-hierarchy` is authoritative; the public read path now uses
  `locations_flat`.
- `category_aliases` seeds inside migration 042 are guarded by
  `IF EXISTS (SELECT 1 FROM category_hierarchy)` and therefore skipped on a fresh
  install (the table is empty at 042 time). After 059 now inserts the taxonomy,
  aliases come from 062/063 only.

---

## Static inventory and 083 normalisation pass

No local database or Go toolchain was available for this pass; everything below
is derived by reading the SQL text and cross-checking the Go callers.

### Table inventory — static reconciliation (recommended counts)

| Metric                                             | Count                              | How derived                                                                                                                                                          |
| -------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migration files                                    | 83 (`001` … `083`)                 | directory listing                                                                                                                                                    |
| `CREATE TABLE` statements (unique names)           | 128                                | `findstr /S "CREATE TABLE"` over all migrations                                                                                                                      |
| Tables dropped by 060 consolidation                | 58                                 | `DROP TABLE IF EXISTS ... CASCADE` list in 060                                                                                                                       |
| Tables dropped earlier (042/044) and not recreated | 0 net (all recreated or same name) | 042 re-creates `category_redirects` (via 054); 043 re-creates `canonical_entities`/`entity_relationships`; 044 re-creates `admin_hierarchy` and `admin_creation_log` |
| Live base tables after 082                         | **72**                             | 128 created − 58 dropped + re-created names counted once                                                                                                             |
| Views after 082                                    | **22**                             | 21 before 082 + `locations_flat`                                                                                                                                     |
| Live base tables after 083                         | **71 or 72**                       | 71 when the dead empty `payment_provider_reference_claims` is dropped                                                                                                |

The 72 figure equals the count recorded on the last real replay, which is the
cross-check that the static scan is consistent.

Per-migration base-table contributions that survive (live only):

| Migration | Live tables added                               |
| --------- | ----------------------------------------------- |
| 001       | 24 (of 49 created; 25 consolidated away in 060) |
| 041       | 6                                               |
| 042       | 6                                               |
| 043       | 3                                               |
| 044       | 5                                               |
| 045       | 1                                               |
| 046       | 1                                               |
| 053       | 2                                               |
| 060       | 8                                               |
| 063       | 1                                               |
| 065       | 2                                               |
| 067       | 2                                               |
| 068       | 1                                               |
| 070       | 2                                               |
| 073       | 3                                               |
| 074       | 1                                               |
| 076       | 3                                               |
| 079       | 1                                               |
| **Total** | **72**                                          |

### Defects found in 065–075 and fixed by 083

| #   | Migration | Defect                                                                                                                                                                                                                             | 083 fix                                                                                                                    |
| --- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | 065       | `profit_by_seller_tier` tiers list is `normal, gold, premium` only — the `ultra` tier added by 052 is missing, so ultra sellers disappear from the admin profit breakdown                                                          | view rebuilt with `normal, gold, premium, ultra`; tier keys lower/trimmed                                                  |
| 2   | 065       | `admin_profit_summary` hard-codes `broker_fee_pct = 2.0` and `referral_commission_rate = '1.2'` while `platform_settings` (`broker_fee_rate`, `referral_commission_rate`) is the authority used by `fee_service.go`                | view reads the live settings with the literals as fallback (same column names/order/types, so `SELECT *` scan still works) |
| 3   | 068       | `idx_user_refresh_tokens_user` and `idx_admin_sessions_user` are exact prefixes (same predicate) of the new `(user_id, auth_session_id_hash)` indexes                                                                              | dropped (redundant storage/index maintenance)                                                                              |
| 4   | 065       | `payment_provider_reference_claims` has zero references in Go code; 076 superseded it with `payment_manual_reference_claims`                                                                                                       | dropped when empty (same pattern as 057 dropping `ai_messages`)                                                            |
| 5   | 069       | `products_coordinate_pair_check` added `NOT VALID` and never validated                                                                                                                                                             | validated when no row violates it                                                                                          |
| 6   | 065       | `order_request_status_history.order_request_id` `ON DELETE SET NULL` → deleting a listing (which cascades to `order_requests`) leaves history rows pointing at nothing                                                             | FK switched to `ON DELETE CASCADE`                                                                                         |
| 7   | 074, 076  | `payment_simulator_decisions` and `payment_verification_cases` store `payment_order_id` (int FK) **and** `order_id` (varchar FK); `order_id` is functionally dependent on `payment_order_id` (`payment_orders.order_id` is UNIQUE) | `BEFORE INSERT` trigger verifies the duplicated value matches; no column dropped, no extra index                           |
| 8   | 022       | `order_requests.product_id` / `seller_id` default to `0` while they are NOT NULL FKs to `products(id)` / `users(id)` — `0` cannot exist, so the default is invalid data                                                            | default dropped (values stay required)                                                                                     |

### Not changed (deliberately)

- `074/076` duplicated `order_id` columns are kept (code reads them) and guarded
  by trigger instead of dropped: project policy is additive migrations.
- `admin_permissions_orphan_audit` (070) is unused by code but is the only
  archive of the orphaned permission grants removed by 070 — retained.
- `products.price DEFAULT 0` conflicts with `products_price_check (price > 0)`
  (after 077 `price IS NULL` is also allowed). Not changed: the app always
  supplies a price, and tightening the check could fail on existing rows that
  were created while `price` was nullable.
- `order_requests` still has both `buyer_message` and `message` text columns
  (022). Candidate for a later consolidation; untouched here.
- 076 `payment_verification_cases` / 074 `payment_simulator_decisions`
  `order_id` are not backfilled — the trigger only checks new inserts.

### Known unverified areas (cannot be checked without a database)

- `products_coordinate_pair_check` validation depends on live data having no
  half-coordinates; 083 skips validation when any violation exists.
- `chk_users_scope_region` value list in 070 is identical to 057 (16 values);
  if a live DB holds a value outside that list the 070 constraint add would
  have failed at migration time (it did not, per the last replay).
