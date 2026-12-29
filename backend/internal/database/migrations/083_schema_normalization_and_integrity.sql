-- ============================================================================
-- 083_schema_normalization_and_integrity.sql
--
-- Static audit of migrations 065..075 (no local replay). Smallest-footprint
-- normalisation: derived objects corrected (views, indexes, constraints, one
-- dead empty table). No column is dropped and no historical row is deleted.
--
--  1. profit_by_seller_tier (065) lost the 'ultra' seller tier added by 052:
--     the tiers CTE listed only normal/gold/premium, so ultra sellers and
--     their fees/volume were silently excluded from the admin profit
--     breakdown. Tier keys are normalised (trim + lower) so the
--     upgrade_requests value joins reliably.
--
--  2. admin_profit_summary (065) hard-coded broker_fee_pct = 2.0 and
--     referral_commission_rate = '1.2' while platform_settings is the
--     authority (fee_service.go reads broker_fee_rate /
--     referral_commission_rate). Read the live settings with the old
--     literals as fallback. Column names, order and types are unchanged so
--     AdminRepo.ProfitSummary (SELECT * -> row.Scan) keeps working.
--
--  3. 068 added (user_id, auth_session_id_hash) partial indexes on
--     user_refresh_tokens and admin_sessions. The older single-column
--     partial indexes on the same user_id column use the identical predicate
--     and are exact prefixes of the new indexes -> redundant storage/index
--     maintenance. Dropped.
--
--  4. payment_provider_reference_claims (065) has zero references anywhere in
--     the backend; 076 superseded it with payment_manual_reference_claims.
--     Dropped only when the table is empty (same pattern as 057 did for
--     ai_messages).
--
--  5. products_coordinate_pair_check (069) was added NOT VALID and never
--     validated. Validate it when no row violates it.
--
--  6. order_request_status_history.order_request_id (065) was
--     ON DELETE SET NULL: deleting a listing cascades to order_requests (022)
--     and leaves history rows that reference nothing. Switch to CASCADE.
--
--  7. 074/076 store payment_order_id (integer FK) and order_id (varchar FK)
--     side by side. payment_orders.order_id is UNIQUE, so order_id is
--     functionally dependent on payment_order_id; a BEFORE INSERT trigger
--     keeps the duplicated value from drifting.
--
--  8. order_requests.product_id / seller_id default to 0 while they are
--     NOT NULL FKs to products(id) / users(id): id 0 cannot exist, so the
--     default is invalid data. Drop the default (the value stays required).
--
-- Idempotent: safe to re-run.
-- ============================================================================

-- ── 1. profit_by_seller_tier: include `ultra`, normalise the tier key ───────
CREATE OR REPLACE VIEW profit_by_seller_tier AS
WITH tiers(tier) AS (
    VALUES ('normal'::text), ('gold'), ('premium'), ('ultra')
),
prod_stats AS (
    SELECT LOWER(COALESCE(u.tier::text, 'normal')) AS tier,
           COUNT(p.id) AS products,
           COALESCE(SUM(p.total_fee_amount) FILTER (WHERE p.fee_paid = TRUE), 0) AS listing_fees
    FROM users u
    LEFT JOIN products p
           ON p.seller_id = u.id AND p.status IN ('approved', 'expired', 'sold')
    WHERE u.role = 'seller'
    GROUP BY 1
),
tx_stats AS (
    SELECT LOWER(COALESCE(u.tier::text, 'normal')) AS tier,
           COALESCE(SUM(t.amount), 0) AS volume,
           COALESCE(SUM(t.broker_fee), 0) AS broker_fees
    FROM users u
    LEFT JOIN transactions t
           ON t.seller_id = u.id AND t.status = 'completed' AND t.tx_scope = 'platform'
    WHERE u.role = 'seller'
    GROUP BY 1
),
upg_stats AS (
    SELECT LOWER(BTRIM(COALESCE(NULLIF(requested_tier, ''), 'gold'))) AS tier,
           COALESCE(SUM(amount), 0) AS upgrade_fees
    FROM upgrade_requests
    WHERE status = 'approved' AND role = 'seller'
    GROUP BY 1
)
SELECT t.tier,
       COALESCE(ps.products, 0)::integer AS products,
       COALESCE(ts.volume, 0)::double precision AS volume,
       COALESCE(ts.broker_fees, 0)::double precision AS broker_fees,
       COALESCE(ps.listing_fees, 0)::double precision AS listing_fees,
       COALESCE(us.upgrade_fees, 0)::double precision AS upgrade_fees,
       (COALESCE(ts.broker_fees, 0) + COALESCE(ps.listing_fees, 0) + COALESCE(us.upgrade_fees, 0))::double precision AS total_profit
FROM tiers t
LEFT JOIN prod_stats ps ON ps.tier = t.tier
LEFT JOIN tx_stats ts ON ts.tier = t.tier
LEFT JOIN upg_stats us ON us.tier = t.tier;

-- ── 2. admin_profit_summary: live fee settings instead of literals ──────────
CREATE OR REPLACE VIEW admin_profit_summary AS
SELECT
    (SELECT COUNT(*)::integer FROM transactions WHERE status = 'completed' AND tx_scope = 'platform') AS total_transactions,
    (SELECT COALESCE(SUM(amount), 0)::double precision FROM transactions WHERE status = 'completed' AND tx_scope = 'platform') AS gross_volume,
    (SELECT COALESCE(SUM(broker_fee), 0)::double precision FROM transactions WHERE status = 'completed' AND tx_scope = 'platform') AS broker_fee_revenue,
    COALESCE(
        (SELECT CASE WHEN BTRIM(value) ~ '^[0-9]+([.][0-9]+)?$'
                     THEN BTRIM(value)::double precision END
         FROM platform_settings WHERE key = 'broker_fee_rate'),
        2.0::double precision
    ) AS broker_fee_pct,
    (SELECT COALESCE(SUM(total_fee_amount), 0)::double precision FROM products WHERE fee_paid = TRUE AND status IN ('approved','expired','sold')) AS listing_fee_collected,
    (SELECT COALESCE(SUM(total_fee_amount), 0)::double precision FROM products WHERE fee_paid = FALSE AND status = 'pending') AS listing_fee_outstanding,
    (SELECT COALESCE(SUM(total_fee_amount), 0)::double precision FROM products) AS listing_fee_total,
    (SELECT COALESCE(SUM(amount), 0)::double precision FROM upgrade_requests WHERE status = 'approved' AND role = 'seller') AS seller_upgrade_revenue,
    (SELECT COALESCE(SUM(amount), 0)::double precision FROM upgrade_requests WHERE status = 'approved' AND role = 'buyer') AS buyer_upgrade_revenue,
    (SELECT COALESCE(SUM(amount), 0)::double precision FROM upgrade_requests WHERE status = 'approved') AS total_upgrade_revenue,
    ((SELECT COALESCE(SUM(broker_fee), 0)::double precision FROM transactions WHERE status = 'completed' AND tx_scope = 'platform')
     + (SELECT COALESCE(SUM(total_fee_amount), 0)::double precision FROM products WHERE fee_paid = TRUE AND status IN ('approved','expired','sold'))
     + (SELECT COALESCE(SUM(amount), 0)::double precision FROM upgrade_requests WHERE status = 'approved')) AS total_platform_profit,
    COALESCE(
        (SELECT NULLIF(BTRIM(value), '') FROM platform_settings WHERE key = 'referral_commission_rate'),
        '1.2'
    )::character varying AS referral_commission_rate;

-- ── 3. Redundant partial indexes (exact prefixes of 068 indexes) ────────────
DROP INDEX IF EXISTS public.idx_user_refresh_tokens_user;
DROP INDEX IF EXISTS public.idx_admin_sessions_user;

-- ── 4. Dead empty table from 065 - drop only when it holds zero rows ────────
DO $$
DECLARE
    v_rows BIGINT;
BEGIN
    IF to_regclass('public.payment_provider_reference_claims') IS NOT NULL THEN
        SELECT COUNT(*) INTO v_rows FROM public.payment_provider_reference_claims;
        IF v_rows = 0 THEN
            DROP TABLE IF EXISTS public.payment_provider_reference_claims;
        END IF;
    END IF;
END $$;

-- ── 5. Validate the NOT VALID coordinate-pair check from 069 ───────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'products_coordinate_pair_check'
          AND conrelid = 'products'::regclass
    ) AND NOT EXISTS (
        SELECT 1 FROM products
        WHERE (latitude IS NULL) <> (longitude IS NULL)
    ) THEN
        ALTER TABLE products VALIDATE CONSTRAINT products_coordinate_pair_check;
    END IF;
END $$;

-- ── 6. Status history follows its order request (no orphan rows) ───────────
DO $$
BEGIN
    IF to_regclass('public.order_request_status_history') IS NOT NULL THEN
        ALTER TABLE order_request_status_history
            DROP CONSTRAINT IF EXISTS order_request_status_history_order_request_id_fkey;
        ALTER TABLE order_request_status_history
            ADD CONSTRAINT order_request_status_history_order_request_id_fkey
            FOREIGN KEY (order_request_id) REFERENCES order_requests(id) ON DELETE CASCADE;
    END IF;
END $$;

-- ── 7. Keep the duplicated order_id columns consistent with their order ─────
CREATE OR REPLACE FUNCTION public.enforce_payment_order_reference_match()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    v_order_id CHARACTER VARYING(64);
BEGIN
    SELECT po.order_id INTO v_order_id
    FROM payment_orders po
    WHERE po.id = NEW.payment_order_id;
    IF v_order_id IS NOT NULL AND NEW.order_id IS DISTINCT FROM v_order_id THEN
        RAISE EXCEPTION 'order_id % does not match payment_orders.order_id % for payment_order_id %',
            NEW.order_id, v_order_id, NEW.payment_order_id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_simulator_decisions_order_ref ON payment_simulator_decisions;
CREATE TRIGGER trg_payment_simulator_decisions_order_ref
    BEFORE INSERT ON payment_simulator_decisions
    FOR EACH ROW EXECUTE FUNCTION public.enforce_payment_order_reference_match();

DROP TRIGGER IF EXISTS trg_payment_verification_cases_order_ref ON payment_verification_cases;
CREATE TRIGGER trg_payment_verification_cases_order_ref
    BEFORE INSERT ON payment_verification_cases
    FOR EACH ROW EXECUTE FUNCTION public.enforce_payment_order_reference_match();

-- ── 8. Invalid defaults (0 is not a products/users id) ──────────────────────
ALTER TABLE order_requests ALTER COLUMN product_id DROP DEFAULT;
ALTER TABLE order_requests ALTER COLUMN seller_id  DROP DEFAULT;

COMMENT ON VIEW profit_by_seller_tier IS
    'Seller profit by tier (normal, gold, premium, ultra). Ultra included since 083.';
COMMENT ON TABLE payment_verification_cases IS
    'Finance exception cases. A user reference is an unverified claim and cannot itself confirm payment. order_id duplicates payment_orders.order_id and is checked by trigger trg_payment_verification_cases_order_ref.';
