package app

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	authport "api/module/auth/port"
	moderationbiz "api/module/moderation/biz"
	usersport "api/module/users/port"
)

// moderationLate holds the staff reads of admin, built after moderation (admin takes its metrics
// and member page sections: moderation ↔ admin); modules.go sets it once admin is built, and
// every call happens after startup.
type moderationLate struct{ staff adminport.ModerationReads }

// moderationStaff gives moderation the moderators' emails (admin).
type moderationStaff struct{ late *moderationLate }

func (s moderationStaff) StaffEmails(ctx context.Context, ids []string) (map[string]string, error) {
	return s.late.staff.StaffEmails(ctx, ids)
}

// moderationAccounts gives moderation the account state (users) and the sessions (auth) of
// members.
type moderationAccounts struct {
	members  usersport.Members
	sessions authport.Accounts
}

func (m moderationAccounts) States(ctx context.Context, ids []string) (map[string]moderationbiz.AccountState, error) {
	rows, err := m.members.AccountsByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	members, err := m.members.MembersByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	emails := make(map[string]string, len(members))
	for _, c := range members {
		if c.Email != nil {
			emails[c.ID] = *c.Email
		}
	}
	out := make(map[string]moderationbiz.AccountState, len(rows))
	for _, a := range rows {
		out[a.ID] = moderationbiz.AccountState{
			Exists: !a.Purged, Status: enum.MemberStatus(a.Status), SuspendedUntil: a.SuspendedUntil,
			OnboardingCompleted: a.OnboardingDone, FirstName: a.FirstName, Locale: a.Locale, Email: emails[a.ID],
		}
	}
	return out, nil
}

func (m moderationAccounts) SetStatus(ctx context.Context, userID string, status enum.MemberStatus, until *time.Time) error {
	return m.members.SetStatus(ctx, userID, string(status), until)
}

func (m moderationAccounts) RevokeSessions(ctx context.Context, userID string) error {
	return m.sessions.RevokeAllSessions(ctx, userID)
}

func (m moderationAccounts) IdentityValues(ctx context.Context, userID string) ([]moderationbiz.IdentityValue, error) {
	rows, err := m.members.IdentityValues(ctx, userID)
	out := make([]moderationbiz.IdentityValue, len(rows))
	for i, r := range rows {
		out[i] = moderationbiz.IdentityValue{Kind: r.Kind, Value: r.Value}
	}
	return out, err
}

func (m moderationAccounts) ExpiredSuspensions(ctx context.Context, now time.Time, limit int) ([]string, error) {
	return m.members.ExpiredSuspensions(ctx, now, limit)
}
