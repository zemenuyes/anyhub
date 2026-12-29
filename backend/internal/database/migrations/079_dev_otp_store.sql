-- ============================================================================
-- 079_dev_otp_store.sql
-- Development-only plain-text OTP store
-- NEVER used in production (table is empty and un-populated outside APP_ENV=development)
-- Rows are auto-expired and deleted after 10 minutes.
-- ============================================================================

CREATE TABLE IF NOT EXISTS dev_otp_store (
    id          BIGSERIAL PRIMARY KEY,
    phone       VARCHAR(30)  NOT NULL DEFAULT '',
    email       VARCHAR(255) NOT NULL DEFAULT '',
    purpose     VARCHAR(50)  NOT NULL,
    code        VARCHAR(10)  NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW() + INTERVAL '10 minutes'
);

CREATE INDEX IF NOT EXISTS idx_dev_otp_phone   ON dev_otp_store(phone, purpose, expires_at);
CREATE INDEX IF NOT EXISTS idx_dev_otp_email   ON dev_otp_store(email, purpose, expires_at);
CREATE INDEX IF NOT EXISTS idx_dev_otp_expires ON dev_otp_store(expires_at);
