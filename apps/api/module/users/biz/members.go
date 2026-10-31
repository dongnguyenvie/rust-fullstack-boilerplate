package biz

import (
	"context"
	"strings"
	"time"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// MembersStore is what the member lookups need from storage.
type MembersStore interface {
	FindUser(ctx context.Context, id string) (*model.User, error)
	FindUserByEmail(ctx context.Context, email string) (*model.User, error)
	// FindUsers returns the users among ids (one query).
	FindUsers(ctx context.Context, ids []string) ([]model.User, error)
	// UpdateUser sets columns (snake_case) and updated_at.
	UpdateUser(ctx context.Context, id string, fields map[string]any) error
	// TransitionStatus sets status `to` only while it is `from`; false otherwise.
	TransitionStatus(ctx context.Context, id, from, to string, now time.Time) (bool, error)
	// SuspendedBefore lists the SUSPENDED members whose suspension ended before now.
	SuspendedBefore(ctx context.Context, now time.Time, limit int) ([]string, error)
}

var _ port.Members = (*Members)(nil)

// Members implements port.Members: the member lookups other modules use (support, notifications,
// admin, moderation, safety).
type Members struct {
	store MembersStore
	d     Deps
}

// NewMembers returns the use case.
func NewMembers(store MembersStore, d Deps) *Members { return &Members{store: store, d: d} }

func toPortMember(u *model.User) port.Member {
	return port.Member{
		ID: u.ID, Email: contactEmailOf(u), Phone: u.Phone, FirstName: u.FirstName, Status: u.Status,
		Locale: u.Locale, TimeZone: u.TimeZone, Lat: u.Lat, Lng: u.Lng, CreatedAt: u.CreatedAt,
	}
}

func toAccount(u *model.User) port.Account {
	return port.Account{
		ID: u.ID, Status: u.Status, FirstName: u.FirstName, Birthday: u.Birthday, Gender: u.Gender,
		InterestedIn: []string(u.InterestedIn), Lat: u.Lat, Lng: u.Lng, LastActiveAt: u.LastActiveAt,
		Locale: u.Locale, SuspendedUntil: u.SuspendedUntil, OnboardingDone: u.OnboardingCompletedAt != nil,
		Purged: u.PurgedAt != nil,
	}
}

// MemberByID implements port.Members.
func (u *Members) MemberByID(ctx context.Context, id string) (port.Member, bool, error) {
	m, err := u.store.FindUser(ctx, id)
	if err != nil || m == nil {
		return port.Member{}, false, err
	}
	return toPortMember(m), true, nil
}

// MembersByID implements port.Members.
func (u *Members) MembersByID(ctx context.Context, ids []string) ([]port.Member, error) {
	rows, err := u.store.FindUsers(ctx, ids)
	out := make([]port.Member, len(rows))
	for i := range rows {
		out[i] = toPortMember(&rows[i])
	}
	return out, err
}

// MemberByEmail implements port.Members.
func (u *Members) MemberByEmail(ctx context.Context, email string) (port.Member, bool, error) {
	m, err := u.store.FindUserByEmail(ctx, strings.ToLower(strings.TrimSpace(email)))
	if err != nil || m == nil {
		return port.Member{}, false, err
	}
	return toPortMember(m), true, nil
}

// IsActiveMember implements port.Members: only ACTIVE members (onboarded, visible, not paused,
// hidden, suspended, banned or deleted).
func (u *Members) IsActiveMember(ctx context.Context, id string) (bool, error) {
	m, err := u.store.FindUser(ctx, id)
	if err != nil || m == nil {
		return false, err
	}
	return m.Status == string(enum.MemberStatusActive), nil
}

// Account implements port.Members.
func (u *Members) Account(ctx context.Context, id string) (port.Account, bool, error) {
	m, err := u.store.FindUser(ctx, id)
	if err != nil || m == nil {
		return port.Account{}, false, err
	}
	return toAccount(m), true, nil
}

// AccountsByID implements port.Members.
func (u *Members) AccountsByID(ctx context.Context, ids []string) ([]port.Account, error) {
	rows, err := u.store.FindUsers(ctx, ids)
	out := make([]port.Account, len(rows))
	for i := range rows {
		out[i] = toAccount(&rows[i])
	}
	return out, err
}

// SetInterestedIn implements port.Members.
func (u *Members) SetInterestedIn(ctx context.Context, id string, genders []string) error {
	return u.store.UpdateUser(ctx, id, map[string]any{"interested_in": TextArray(genders)})
}

// TransitionStatus implements port.Members.
func (u *Members) TransitionStatus(ctx context.Context, id, from, to string) (bool, error) {
	return u.store.TransitionStatus(ctx, id, from, to, u.d.Clock.Now())
}

// SetStatus implements port.Members. A member pending deletion keeps the status kept for restore
// (ACC-62).
func (u *Members) SetStatus(ctx context.Context, id, status string, suspendedUntil *time.Time) error {
	m, err := u.store.FindUser(ctx, id)
	if err != nil || m == nil {
		return err
	}
	field := "status"
	if m.Status == string(enum.MemberStatusDeleted) {
		field = "status_before_deletion"
	}
	return u.store.UpdateUser(ctx, id, map[string]any{field: status, "suspended_until": suspendedUntil})
}

// ExpiredSuspensions implements port.Members.
func (u *Members) ExpiredSuspensions(ctx context.Context, now time.Time, limit int) ([]string, error) {
	return u.store.SuspendedBefore(ctx, now, limit)
}

// IdentityValues implements port.Members.
func (u *Members) IdentityValues(ctx context.Context, id string) ([]port.IdentityValue, error) {
	m, err := u.store.FindUser(ctx, id)
	if err != nil || m == nil {
		return nil, err
	}
	identities, err := u.d.Identities.Identities(ctx, id)
	if err != nil {
		return nil, err
	}
	var emails []string
	if m.Email != "" {
		emails = append(emails, strings.ToLower(m.Email))
	}
	values := IdentityValues(emails, identities)
	out := make([]port.IdentityValue, len(values))
	for i, v := range values {
		out[i] = port.IdentityValue{Kind: v.Kind, Value: v.Value}
	}
	return out, nil
}

// IdentityChanges implements port.Members.
func (u *Members) IdentityChanges(ctx context.Context, since time.Time, limit int) ([]port.IdentityStamp, error) {
	rows, err := u.d.Identities.IdentityChangesSince(ctx, since, limit)
	out := make([]port.IdentityStamp, len(rows))
	for i, r := range rows {
		out[i] = port.IdentityStamp{UserID: r.UserID, ChangedAt: r.ChangedAt}
	}
	return out, err
}
