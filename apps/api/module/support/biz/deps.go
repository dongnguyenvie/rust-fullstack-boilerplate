// Package biz is the support module's use cases, one file each: a member's request with an optional
// screenshot (APP-15..20b), the admin inbox (APP-20) and the mails around them.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/audit"
	"api/component/mailer/templates"
	"api/component/queue"
	filesport "api/module/files/port"
	usersport "api/module/users/port"
)

// Store is the support storage: every use case's store (storage.Store implements it).
type Store interface {
	// InTx runs fn in a transaction (a savepoint inside one), ENG-489.
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	SubmitRequestStore
	ListRequestsStore
	GetRequestStore
	CloseRequestStore
	// gen:store
}

// Files is what the module asks of the files module (screenshots, APP-20b).
type Files interface {
	Presign(ctx context.Context, userID string, in filesport.PresignInput) (filesport.Upload, error)
	Confirm(ctx context.Context, id, userID string) (filesport.File, error)
	Get(ctx context.Context, id, userID string) (filesport.File, error)
	Attach(ctx context.Context, id, userID string) (bool, error)
	Release(ctx context.Context, id string) error
	ReadURL(ctx context.Context, id string, ttl time.Duration) (string, error)
}

// Members answers the account behind signed-in requests, one batch per call (users).
type Members interface {
	Members(ctx context.Context, ids []string) (map[string]usersport.SupportMember, error)
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock clock.Clock
	Log   *slog.Logger
	Audit audit.Writer
	Jobs  queue.Enqueuer
	Mail  *templates.Mailer
	// InboxEmail is SUPPORT_INBOX_EMAIL; AdminURL is the inbox link in the staff mail.
	InboxEmail string
	AdminURL   string

	Files   Files
	Members Members
}
