package biz

import (
	"context"
	"strings"
	"time"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// MemberStore reads and updates the member row.
type MemberStore interface {
	FindUser(ctx context.Context, id string) (*model.User, error)
	FindUserByEmail(ctx context.Context, email string) (*model.User, error)
	// UpdateUser sets columns (snake_case) and updated_at.
	UpdateUser(ctx context.Context, id string, fields map[string]any) error
	// ConfirmBirthday sets the birthday if none is confirmed yet; false when one was.
	ConfirmBirthday(ctx context.Context, id string, birthday, now time.Time) (bool, error)
	// CompleteOnboarding sets ACTIVE if still ONBOARDING and not completed; false otherwise.
	CompleteOnboarding(ctx context.Context, id string, now time.Time) (bool, error)
	// FindUsers returns the users among ids (one query).
	FindUsers(ctx context.Context, ids []string) ([]model.User, error)
	// TransitionStatus sets status `to` only while it is `from`; false otherwise.
	TransitionStatus(ctx context.Context, id, from, to string, now time.Time) (bool, error)
	// SuspendedBefore lists the SUSPENDED members whose suspension ended before now.
	SuspendedBefore(ctx context.Context, now time.Time, limit int) ([]string, error)
	// IdentityChangesSince lists members whose identities were created or changed after since.
	IdentityChangesSince(ctx context.Context, since time.Time, limit int) ([]port.IdentityStamp, error)
}

// OnboardingStatus is PRO-2: the first step that is not complete, DONE once every step is.
type OnboardingStatus struct {
	Completed bool                `json:"completed"`
	NextStep  enum.OnboardingStep `json:"nextStep"`
}

// MyAccount is the signed-in member's own account. Coordinates are the member's own and never shown to
// others (PRO-11).
type MyAccount struct {
	ID                    string            `json:"id"`
	Email                 *string           `json:"email" doc:"Null for a member who signed up with a phone number only (ACC-152)"`
	Phone                 *string           `json:"phone"`
	Status                enum.MemberStatus `json:"status"`
	FirstName             *string           `json:"firstName"`
	Birthday              *string           `json:"birthday" format:"date"`
	BirthdayConfirmedAt   *time.Time        `json:"birthdayConfirmedAt"`
	Gender                *enum.Gender      `json:"gender"`
	InterestedIn          []enum.Gender     `json:"interestedIn"`
	Lat                   *float64          `json:"lat"`
	Lng                   *float64          `json:"lng"`
	LocationUpdatedAt     *time.Time        `json:"locationUpdatedAt"`
	TimeZone              string            `json:"timeZone"`
	Locale                enum.Locale       `json:"locale"`
	OnboardingCompletedAt *time.Time        `json:"onboardingCompletedAt"`
	Onboarding            OnboardingStatus  `json:"onboarding"`
}

func isPlaceholderEmail(email string) bool { return strings.HasSuffix(email, ".invalid") }

func contactEmailOf(u *model.User) *string {
	if isPlaceholderEmail(u.Email) {
		return nil
	}
	e := u.Email
	return &e
}

func dateOnly(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := t.UTC().Format(time.DateOnly)
	return &s
}

// MyAccount returns the member with its onboarding status (PRO-2).
func (s *Service) MyAccount(ctx context.Context, userID string) (MyAccount, error) {
	u, err := s.member(ctx, userID)
	if err != nil {
		return MyAccount{}, err
	}
	status, err := s.onboardingStatus(ctx, u)
	if err != nil {
		return MyAccount{}, err
	}
	return toMe(u, status), nil
}

func toMe(u *model.User, status OnboardingStatus) MyAccount {
	interested := make([]enum.Gender, 0, len(u.InterestedIn))
	for _, g := range u.InterestedIn {
		interested = append(interested, enum.Gender(g))
	}
	var gender *enum.Gender
	if u.Gender != nil {
		g := enum.Gender(*u.Gender)
		gender = &g
	}
	return MyAccount{
		ID: u.ID, Email: contactEmailOf(u), Phone: u.Phone, Status: enum.MemberStatus(u.Status), FirstName: u.FirstName,
		Birthday: dateOnly(u.Birthday), BirthdayConfirmedAt: u.BirthdayConfirmedAt, Gender: gender, InterestedIn: interested,
		Lat: u.Lat, Lng: u.Lng, LocationUpdatedAt: u.LocationUpdatedAt, TimeZone: u.TimeZone, Locale: localeOf(u.Locale),
		OnboardingCompletedAt: u.OnboardingCompletedAt, Onboarding: status,
	}
}

// member is the caller's own row; a deleted or purged account answers NOT_FOUND.
func (s *Service) member(ctx context.Context, userID string) (*model.User, error) {
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	if u == nil || u.Status == string(enum.MemberStatusDeleted) {
		return nil, model.ErrNotFound
	}
	return u, nil
}

func (s *Service) onboardingStatus(ctx context.Context, u *model.User) (OnboardingStatus, error) {
	next, err := s.nextStep(ctx, u)
	return OnboardingStatus{Completed: u.OnboardingCompletedAt != nil, NextStep: next}, err
}

// nextStep is PRO-1: name, birthday, gender, interested in, photos, location.
func (s *Service) nextStep(ctx context.Context, u *model.User) (enum.OnboardingStep, error) {
	switch {
	case u.FirstName == nil || *u.FirstName == "":
		return enum.OnboardingStepName, nil
	case u.BirthdayConfirmedAt == nil:
		return enum.OnboardingStepBirthday, nil
	case u.Gender == nil:
		return enum.OnboardingStepGender, nil
	case len(u.InterestedIn) == 0:
		return enum.OnboardingStepInterestedIn, nil
	}
	usable, err := s.Photos.CountUsable(ctx, u.ID)
	if err != nil {
		return "", err
	}
	if usable < model.PhotosMin {
		return enum.OnboardingStepPhotos, nil
	}
	if u.Lat == nil || u.Lng == nil {
		return enum.OnboardingStepLocation, nil
	}
	return enum.OnboardingStepDone, nil
}

func toPortMember(u *model.User) port.Member {
	return port.Member{
		ID: u.ID, Email: contactEmailOf(u), Phone: u.Phone, FirstName: u.FirstName, Status: u.Status,
		Locale: u.Locale, TimeZone: u.TimeZone, Lat: u.Lat, Lng: u.Lng, CreatedAt: u.CreatedAt,
	}
}

// MemberByID implements port.Members.
func (s *Service) MemberByID(ctx context.Context, id string) (port.Member, bool, error) {
	u, err := s.Store.FindUser(ctx, id)
	if err != nil || u == nil {
		return port.Member{}, false, err
	}
	return toPortMember(u), true, nil
}

// MemberByEmail implements port.Members.
func (s *Service) MemberByEmail(ctx context.Context, email string) (port.Member, bool, error) {
	u, err := s.Store.FindUserByEmail(ctx, strings.ToLower(strings.TrimSpace(email)))
	if err != nil || u == nil {
		return port.Member{}, false, err
	}
	return toPortMember(u), true, nil
}

// IsActiveMember implements port.Members: only ACTIVE members (onboarded, visible, not paused,
// hidden, suspended, banned or deleted).
func (s *Service) IsActiveMember(ctx context.Context, id string) (bool, error) {
	u, err := s.Store.FindUser(ctx, id)
	if err != nil || u == nil {
		return false, err
	}
	return u.Status == string(enum.MemberStatusActive), nil
}
