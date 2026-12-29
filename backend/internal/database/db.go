package database

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/your-org/used-tools-marketplace/internal/config"
)

func newPool(cfg *config.Config) (*pgxpool.Pool, error) {
	poolCfg, err := pgxpool.ParseConfig(cfg.DSN())
	if err != nil {
		return nil, fmt.Errorf("parse DSN: %w", err)
	}

	if v := cfg.DBMaxConns; v > 0 {
		poolCfg.MaxConns = int32(v)
	}
	if v := cfg.DBMinConns; v > 0 {
		poolCfg.MinConns = int32(v)
	}
	poolCfg.MaxConnLifetime = 30 * time.Minute
	poolCfg.MaxConnIdleTime = 5 * time.Minute

	pool, err := pgxpool.NewWithConfig(context.Background(), poolCfg)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(context.Background()); err != nil {
		return nil, err
	}
	return pool, nil
}

// NewPool opens a connection pool. Schema creation is handled by RunMigrations
// after the connection is established, so a fresh database can start cleanly.
func NewPool(cfg *config.Config) (*pgxpool.Pool, error) {
	return newPool(cfg)
}

// NewPoolNoSchema creates a pool without running ensureSchema. Use for the migrate command.
func NewPoolNoSchema(cfg *config.Config) (*pgxpool.Pool, error) {
	return newPool(cfg)
}
