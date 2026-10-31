// Package biz holds the admin module's use cases, one file each: staff sign-in (password + TOTP),
// sessions, accounts, the audit log, the metrics dashboard and the member console.
package biz

import (
	"context"
	"log/slog"

	"api/common/clock"
	"api/component/audit"
	"api/component/crypto"
	"api/component/hasher"
	"api/component/tokenprovider"
	"api/module/admin/port"
)

// Store is the admin storage: every use case's store (storage.Store implements it).
type Store interface {
	SignInStore
	VerifyTotpStore
	TotpSetupStore
	TotpConfirmStore
	RefreshStore
	SignOutStore
	GetMeStore
	ChangePasswordStore
	ValidateTokenStore
	ListAccountsStore
	CreateAccountStore
	SetAccountRoleStore
	DisableAccountStore
	EnableAccountStore
	ResetTotpStore
	ListAuditLogStore
	ReportMetricsStore
	MetricsDailyStore
	MetricsBackfillStore
	InitialBackfillStore
	// gen:store
}

// Tx runs fn in a database transaction: the store and audit calls made with the ctx fn receives
// commit together or not at all (ADM-3).
type Tx interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Hasher hasher.Hasher
	Tokens tokenprovider.Provider
	Cipher crypto.Cipher
	Audit  audit.Writer
	Clock  clock.Clock
	Log    *slog.Logger
	// Mailer sends the invitation of a new staff account.
	Mailer InviteMailer

	// Sources compute the dashboard metrics (the modules that own the data).
	Sources []port.MetricSource
	// Users is the member search of the console (users).
	Users port.UserDirectory
	// Sections are the blocks of a member's detail page, in wiring order.
	Sections []port.UserDetailSection
}
