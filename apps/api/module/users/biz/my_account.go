package biz

import (
	"context"
	"strings"
	"time"

	"api/internal/enum"
	"api/module/users/model"
)

// MyAccountStore is what the account read needs from storage.
type MyAccountStore interface {
	FindUser(ctx context.Context, id string) (*model.User, error)
}

// OnboardingStatus is PRO-2: the first step that is not complete, DONE once every step is.
type OnboardingStatus struct {
	Completed bool
	NextStep  enum.OnboardingStep
}

// Me is the signed-in member's own account. Coordinates are the member's own and never shown to
// others (PRO-11).
type Me struct {
	ID                    string
	Email                 *string
	Phone                 *string
	Status                enum.MemberStatus
	FirstName             *string
	Birthday              *string
	BirthdayConfirmedAt   *time.Time
	Gender                *enum.Gender
	InterestedIn          []enum.Gender
	Lat                   *float64
	Lng                   *float64
	LocationUpdatedAt     *time.Time
	TimeZone              string
	Locale                enum.Locale
	OnboardingCompletedAt *time.Time
	Onboarding            OnboardingStatus
}

// MyAccount returns the member with its onboarding status (PRO-2). The onboarding use cases share
// it to answer with the saved account.
type MyAccount struct {
	store MyAccountStore
	d     Deps
}

// NewMyAccount returns the use case.
func NewMyAccount(store MyAccountStore, d Deps) *MyAccount { return &MyAccount{store: store, d: d} }

// Run returns the caller's account.
func (u *MyAccount) Run(ctx context.Context, userID string) (Me, error) {
	m, err := u.Member(ctx, userID)
	if err != nil {
		return Me{}, err
	}
	status, err := u.Status(ctx, m)
	if err != nil {
		return Me{}, err
	}
	return toMe(m, status), nil
}

// Member is the caller's own row; a deleted or purged account answers NOT_FOUND.
func (u *MyAccount) Member(ctx context.Context, userID string) (*model.User, error) {
	m, err := u.store.FindUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	if m == nil || m.Status == string(enum.MemberStatusDeleted) {
		return nil, model.ErrNotFound
	}
	return m, nil
}

// Status is the onboarding status of the row.
func (u *MyAccount) Status(ctx context.Context, m *model.User) (OnboardingStatus, error) {
	next, err := u.nextStep(ctx, m)
	return OnboardingStatus{Completed: m.OnboardingCompletedAt != nil, NextStep: next}, err
}

// nextStep is PRO-1: name, birthday, gender, interested in, photos, location.
func (u *MyAccount) nextStep(ctx context.Context, m *model.User) (enum.OnboardingStep, error) {
	switch {
	case m.FirstName == nil || *m.FirstName == "":
		return enum.OnboardingStepName, nil
	case m.BirthdayConfirmedAt == nil:
		return enum.OnboardingStepBirthday, nil
	case m.Gender == nil:
		return enum.OnboardingStepGender, nil
	case len(m.InterestedIn) == 0:
		return enum.OnboardingStepInterestedIn, nil
	}
	usable, err := u.d.Photos.CountUsable(ctx, m.ID)
	if err != nil {
		return "", err
	}
	if usable < model.PhotosMin {
		return enum.OnboardingStepPhotos, nil
	}
	if m.Lat == nil || m.Lng == nil {
		return enum.OnboardingStepLocation, nil
	}
	return enum.OnboardingStepDone, nil
}

func toMe(m *model.User, status OnboardingStatus) Me {
	interested := make([]enum.Gender, 0, len(m.InterestedIn))
	for _, g := range m.InterestedIn {
		interested = append(interested, enum.Gender(g))
	}
	var gender *enum.Gender
	if m.Gender != nil {
		g := enum.Gender(*m.Gender)
		gender = &g
	}
	return Me{
		ID: m.ID, Email: contactEmailOf(m), Phone: m.Phone, Status: enum.MemberStatus(m.Status), FirstName: m.FirstName,
		Birthday: dateOnly(m.Birthday), BirthdayConfirmedAt: m.BirthdayConfirmedAt, Gender: gender, InterestedIn: interested,
		Lat: m.Lat, Lng: m.Lng, LocationUpdatedAt: m.LocationUpdatedAt, TimeZone: m.TimeZone, Locale: localeOf(m.Locale),
		OnboardingCompletedAt: m.OnboardingCompletedAt, Onboarding: status,
	}
}

func isPlaceholderEmail(email string) bool { return strings.HasSuffix(email, ".invalid") }

func contactEmailOf(m *model.User) *string {
	if isPlaceholderEmail(m.Email) {
		return nil
	}
	e := m.Email
	return &e
}

func dateOnly(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := t.UTC().Format(time.DateOnly)
	return &s
}

// ageOn is the age in whole years at now, in UTC.
func ageOn(birthday, now time.Time) int {
	age := now.Year() - birthday.Year()
	if now.Month() < birthday.Month() || (now.Month() == birthday.Month() && now.Day() < birthday.Day()) {
		age--
	}
	return age
}
