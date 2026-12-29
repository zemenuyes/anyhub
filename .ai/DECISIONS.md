# HUNTIQ — Decisions Log

Architectural and audit decisions, with the reasoning that made them necessary.

## D-001 — Fix DSN construction instead of switching to a Postgres URL

`config.DSN()` emitted `password=%s dbname=%s`. With `DB_PASSWORD` empty, libpq
keyword parsing consumed `dbname=<name>` as the password, so pgx connected to the
server's default database. Chosen fix: quote every libpq value and omit an empty
password (libpq allows `password` to be absent). A `postgres://` URL was rejected
because the existing keyword/value format is used elsewhere and the change would
ripple through config loading.

## D-002 — Keep migrations flat; do not reorganise into domain folders

The runner (`internal/database/migrate.go`) lists only the top-level migrations
directory and stores bare filenames in `schema_migrations`. Reorganising files
into domain sub-directories would either hide them from the runner or break every
existing installation's ledger. Decision: stay flat, keep numbering sequential,
and document the constraint in AGENTS.md. Any future reorganisation must first
change the runner to walk recursively while preserving every filename.

## D-003 — Guard the missing `merchant_branches` table rather than create it

`080_location_directory_seed.sql` updated a table that no migration creates.
Because the table belongs to a feature not present in this checkout, creating it
here would add a speculative table. Decision: wrap the statement in a `DO` block
that checks `to_regclass` and column existence, so fresh installs proceed and
existing installs with the table still get the FK cleanup.

## D-004 — Minimal category foundation seed, guarded to empty installs

The 20k-node classification dataset was intentionally removed from the
repository; the database is authoritative. A fresh install therefore had zero
categories, leaving the browse bar empty. Decision: seed only the curated 34 root
categories that the web application expects (`PUBLIC_CATEGORY_SLUGS`), each with
its classification system code, and only when `category_hierarchy` is empty.
Roots are marked `is_leaf = TRUE` so listings can be created immediately;
administrators can add children through the category admin console. No fabricated
translations: `name_am/om/ti` stay NULL until a real translation is supplied.

## D-005 — Verify against a dedicated audit database

All migration and schema checks run on a throwaway `huntiq_audit` database so
the existing `anyhub` data is never at risk. The audit database is created and
migrated from zero with the real runner, which is what makes "all migrations
apply" a verified statement rather than an assumption.

## D-006 — Make migration 059 persist the canonical taxonomy on a fresh database

`059_canonical_taxonomy_restructure_and_i18n.sql` loads the full ~20,528-node
canonical taxonomy into a temporary table and then only `UPDATE`s rows that
already exist. On a brand-new database nothing exists, so the whole dataset was
discarded and the install was left with the 34-root fallback from migration 081
(no children, no attributes mapping, an almost empty classification tree).

Fix: a `DO` block right after the temp-table data inserts the nodes that are
missing, level by level (parents first so the self-FK holds), with
`ON CONFLICT DO NOTHING` and a parent-existence guard, then re-syncs the `id`
sequence. Existing installations already have every id, so the block inserts
zero rows there and the migration stays idempotent.

## D-007 — Writable `classification_concepts` compatibility view via INSTEAD OF triggers

`classification_concepts` is a view over `category_hierarchy` with `COALESCE`
and constant projections, so it is not auto-updatable. `classification_repo.go`
nevertheless `INSERT`s and `UPDATE`s it (admin classification endpoints), which
PostgreSQL rejects with "cannot insert into view".

Fix (migration 082): add `INSTEAD OF INSERT` / `INSTEAD OF UPDATE` triggers that
map the write onto the canonical `category_hierarchy` row — the same pattern
already used for `classification_placements` in migration 042.

## D-008 — Normalise `category_hierarchy.status` casing

Migration 042 created the column with `DEFAULT 'active'` while the classification
engine filters `status = 'ACTIVE'` (the concepts view projects the raw column),
so concept search returned no rows. Migration 082 upper-cases existing values and
sets the default to `'ACTIVE'`.

## D-009 — `locations_flat` projection instead of the dead legacy `locations` table

The public `/locations/regions|zones|subcities|woredas|search` endpoints read the
legacy flat `locations` table, which no migration ever populates; the canonical
directory (2,449 nodes) lives in `location_hierarchy` (migration 080). Migration
082 adds a read-only `locations_flat` view over `location_hierarchy` and
`location_repo.go` reads that view. The legacy table is left untouched so the
legacy `/admin/locations` CRUD keeps working; `/admin/location-hierarchy` remains
the authoritative admin surface.

## D-010 — Remove the fabricated `schema_migrations` ledger rows

Migrations 060–063 contained `INSERT INTO schema_migrations (version) VALUES
('074'…'077')`. Those are not migration filenames, so the runner ignores them —
they are pure ledger noise. The four inserts were removed and migration 082
deletes the rows from existing databases.

## D-011 — Fix the finance views instead of touching 065

`065_broker_identity_availability_financial_integrity.sql` was already applied on
existing installations; editing it would not re-run. Migration `083` re-creates
`profit_by_seller_tier` (adding the `ultra` tier that 052 introduced) and
`admin_profit_summary` (reading `platform_settings.broker_fee_rate` /
`referral_commission_rate` instead of the literals `2.0` / `'1.2'`), keeping the
column names, order and types identical so `AdminRepo.ProfitSummary` /
`ProfitByTier` (`SELECT *` + `Scan`) keep working.

## D-012 — Drop provably redundant indexes rather than add more

068 added `idx_user_refresh_tokens_auth_session (user_id, auth_session_id_hash)
WHERE is_revoked IS FALSE` and `idx_admin_sessions_auth_session (user_id,
auth_session_id_hash) WHERE revoked_at IS NULL`. The pre-existing
`idx_user_refresh_tokens_user (user_id) WHERE is_revoked IS FALSE` and
`idx_admin_sessions_user (user_id) WHERE revoked_at IS NULL` have the same
predicate and are exact prefixes, so every query they could serve is served by
the compound index. 083 drops the two single-column indexes (smaller footprint,
less write amplification, no behavioural change).

## D-013 — Guard the duplicated `order_id` columns instead of dropping them

074 (`payment_simulator_decisions`) and 076 (`payment_verification_cases`) store
`payment_order_id` (integer FK) and `order_id` (varchar FK) side by side.
`payment_orders.order_id` is UNIQUE, so the varchar copy is functionally
dependent and redundant. Because the Go repositories insert and read both
columns (and the project's migration policy is additive), 083 keeps the columns
and adds one `BEFORE INSERT` trigger (`enforce_payment_order_reference_match`)
that rejects a mismatching pair. No index or column is added.

## D-014 — Drop the dead table only when it is empty; keep the audit table

`payment_provider_reference_claims` (065) is referenced nowhere in the backend
(076 introduced the used `payment_manual_reference_claims`). 083 drops it only
when `COUNT(*) = 0`, mirroring the 057 pattern for `ai_messages`.
`admin_permissions_orphan_audit` (070) is also unused by code, but it is the only
record of the orphaned permission grants that 070 deleted, so it is retained —
it costs two rows of metadata and is never joined.
