package repository

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// DevOTPStore persists plain-text OTP codes for local development.
// It is ONLY written to when APP_ENV=development.
// The table is NEVER populated in production.
type DevOTPStore struct {
	db      *pgxpool.Pool
	enabled bool
}

func NewDevOTPStore(db *pgxpool.Pool, enabled bool) *DevOTPStore {
	return &DevOTPStore{db: db, enabled: enabled}
}

// Save persists a plain OTP code for dev inspection. No-op when disabled.
func (s *DevOTPStore) Save(ctx context.Context, phone, email, purpose, code string) error {
	if !s.enabled || s.db == nil {
		return nil
	}
	_, err := s.db.Exec(ctx,
		`INSERT INTO dev_otp_store (phone, email, purpose, code, expires_at)
		 VALUES ($1, $2, $3, $4, $5)`,
		phone, email, purpose, code, time.Now().Add(10*time.Minute),
	)
	return err
}

// Latest returns the most recently generated unexpired OTP for a phone/purpose pair.
// Returns empty string if not found or disabled.
func (s *DevOTPStore) Latest(ctx context.Context, phone, purpose string) (code string, err error) {
	if !s.enabled || s.db == nil {
		return "", nil
	}
	err = s.db.QueryRow(ctx,
		`SELECT code FROM dev_otp_store
		 WHERE phone = $1 AND purpose = $2 AND expires_at > NOW()
		 ORDER BY created_at DESC LIMIT 1`,
		phone, purpose,
	).Scan(&code)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return code, nil
}

// LatestByEmail returns the most recently generated unexpired OTP for an email/purpose pair.
func (s *DevOTPStore) LatestByEmail(ctx context.Context, email, purpose string) (code string, err error) {
	if !s.enabled || s.db == nil {
		return "", nil
	}
	err = s.db.QueryRow(ctx,
		`SELECT code FROM dev_otp_store
		 WHERE LOWER(email) = LOWER($1) AND purpose = $2 AND expires_at > NOW()
		 ORDER BY created_at DESC LIMIT 1`,
		email, purpose,
	).Scan(&code)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return code, nil
}

// Cleanup removes expired rows. Called periodically or on demand.
func (s *DevOTPStore) Cleanup(ctx context.Context) {
	if !s.enabled || s.db == nil {
		return
	}
	_, _ = s.db.Exec(ctx, `DELETE FROM dev_otp_store WHERE expires_at < NOW()`)
}
