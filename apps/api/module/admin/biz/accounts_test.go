package biz_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"testing"
	"time"

	"api/common/clock"
	"api/common/reqctx"
	"api/component/audit"
	"api/internal/enum"
	"api/module/admin/biz"
	"api/module/admin/model"
)

type accStore struct {
	biz.SetAccountRoleStore
	acc *model.Account
}

func (s *accStore) InTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }
func (s *accStore) ByID(context.Context, string) (*model.Account, error)           { c := *s.acc; return &c, nil }
func (s *accStore) CountOtherActiveAdmins(context.Context, string) (int64, error)  { return 1, nil }
func (s *accStore) SetRole(_ context.Context, _ string, role string, _ time.Time) (*model.Account, error) {
	s.acc.Role = role
	c := *s.acc
	return &c, nil
}

type failingAudit struct{}

func (failingAudit) Write(context.Context, audit.Event) error { return errors.New("audit down") }

// Every account change is audited in the same transaction (REF AdminAccountsService): when the
// audit row cannot be written the change must not be reported as done.
func TestAccountChangeFailsWhenAuditCannotBeWritten(t *testing.T) {
	st := &accStore{acc: &model.Account{ID: "t1", Email: "t@x.test", Role: "moderator", Status: "ACTIVE"}}
	a := biz.NewSetAccountRole(st, biz.Deps{
		Audit: failingAudit{}, Clock: clock.NewFixed(time.Now()), Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
	})
	_, err := a.Run(t.Context(), reqctx.Admin{AdminID: "root"}, "t1", enum.RoleNameAdmin)
	if err == nil {
		t.Fatalf("role change succeeded without an audit row (role is now %s): audit must share the transaction", st.acc.Role)
	}
}
