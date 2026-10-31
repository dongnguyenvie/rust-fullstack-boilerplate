// Command seed writes the reference data every environment needs: placeholder legal documents
// (v1, EN and VI), the default app config row and the first admin (ADMIN_EMAIL / ADMIN_PASSWORD).
// It is idempotent. Staff roles and permissions are code, not rows.
//
//	pnpm --filter api seed
package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"os/signal"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"api/component/hasher/argon2id"
	"api/internal/config"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()

	cfg, err := config.Load()
	if err != nil {
		return err
	}
	db, err := gorm.Open(postgres.Open(cfg.DatabaseURL), &gorm.Config{Logger: gormlogger.Default.LogMode(gormlogger.Warn)})
	if err != nil {
		return fmt.Errorf("database: %w", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		defer func() { _ = sqlDB.Close() }()
	}
	db = db.WithContext(ctx)
	log := slog.New(slog.NewTextHandler(os.Stdout, nil))

	if err := seedLegalDocuments(db, log); err != nil {
		return fmt.Errorf("legal documents: %w", err)
	}
	if err := seedAppConfig(db, log); err != nil {
		return fmt.Errorf("app config: %w", err)
	}
	if cfg.Auth.AdminEmail != "" && cfg.Auth.AdminPassword != "" {
		if err := seedAdmin(db, argon2id.New(argon2id.DefaultParams), cfg.Auth.AdminEmail, cfg.Auth.AdminPassword, log); err != nil {
			return fmt.Errorf("admin: %w", err)
		}
	} else {
		log.Info("admin skipped: ADMIN_EMAIL / ADMIN_PASSWORD not set")
	}

	return nil
}
