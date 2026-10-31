package biz

import (
	"context"
	"strings"
	"time"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

func toAccount(u *model.User) port.Account {
	return port.Account{
		ID: u.ID, Status: u.Status, FirstName: u.FirstName, Birthday: u.Birthday, Gender: u.Gender,
		InterestedIn: []string(u.InterestedIn), Lat: u.Lat, Lng: u.Lng, LastActiveAt: u.LastActiveAt,
		Locale: u.Locale, SuspendedUntil: u.SuspendedUntil, OnboardingDone: u.OnboardingCompletedAt != nil,
		Purged: u.PurgedAt != nil,
	}
}

// Account implements port.Members.
func (s *Service) Account(ctx context.Context, id string) (port.Account, bool, error) {
	u, err := s.Store.FindUser(ctx, id)
	if err != nil || u == nil {
		return port.Account{}, false, err
	}
	return toAccount(u), true, nil
}

// AccountsByID implements port.Members.
func (s *Service) AccountsByID(ctx context.Context, ids []string) ([]port.Account, error) {
	rows, err := s.Store.FindUsers(ctx, ids)
	out := make([]port.Account, len(rows))
	for i := range rows {
		out[i] = toAccount(&rows[i])
	}
	return out, err
}

// SetInterestedIn implements port.Members.
func (s *Service) SetInterestedIn(ctx context.Context, id string, genders []string) error {
	return s.Store.UpdateUser(ctx, id, map[string]any{"interested_in": TextArray(genders)})
}

// TransitionStatus implements port.Members.
func (s *Service) TransitionStatus(ctx context.Context, id, from, to string) (bool, error) {
	return s.Store.TransitionStatus(ctx, id, from, to, s.Clock.Now())
}

// SetStatus implements port.Members. A member pending deletion keeps the status kept for restore
// (ACC-62).
func (s *Service) SetStatus(ctx context.Context, id, status string, suspendedUntil *time.Time) error {
	u, err := s.Store.FindUser(ctx, id)
	if err != nil || u == nil {
		return err
	}
	field := "status"
	if u.Status == string(enum.MemberStatusDeleted) {
		field = "status_before_deletion"
	}
	return s.Store.UpdateUser(ctx, id, map[string]any{field: status, "suspended_until": suspendedUntil})
}

// ExpiredSuspensions implements port.Members.
func (s *Service) ExpiredSuspensions(ctx context.Context, now time.Time, limit int) ([]string, error) {
	return s.Store.SuspendedBefore(ctx, now, limit)
}

// IdentityValues implements port.Members.
func (s *Service) IdentityValues(ctx context.Context, id string) ([]port.IdentityValue, error) {
	u, err := s.Store.FindUser(ctx, id)
	if err != nil || u == nil {
		return nil, err
	}
	identities, err := s.Store.ListIdentities(ctx, id)
	if err != nil {
		return nil, err
	}
	var emails []string
	if u.Email != "" {
		emails = append(emails, strings.ToLower(u.Email))
	}
	values := IdentityValues(emails, identities)
	out := make([]port.IdentityValue, len(values))
	for i, v := range values {
		out[i] = port.IdentityValue{Kind: v.Kind, Value: v.Value}
	}
	return out, nil
}

// IdentityChanges implements port.Members.
func (s *Service) IdentityChanges(ctx context.Context, since time.Time, limit int) ([]port.IdentityStamp, error) {
	return s.Store.IdentityChangesSince(ctx, since, limit)
}
