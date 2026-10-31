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

// OnboardingStatus is ACC-180: NAME until the first name is saved, DONE after.
type OnboardingStatus struct {
	Completed bool
	NextStep  enum.OnboardingStep
}

// Me is the signed-in member's own account.
type Me struct {
	ID                    string
	Email                 *string
	Phone                 *string
	Status                enum.MemberStatus
	FirstName             *string
	TimeZone              string
	Locale                enum.Locale
	OnboardingCompletedAt *time.Time
	Onboarding            OnboardingStatus
}

// MyAccount returns the member with its onboarding status (ACC-180). The onboarding use cases share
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
func (u *MyAccount) Status(_ context.Context, m *model.User) (OnboardingStatus, error) {
	return OnboardingStatus{Completed: m.OnboardingCompletedAt != nil, NextStep: nextStep(m)}, nil
}

// nextStep is ACC-180: the name, then DONE.
func nextStep(m *model.User) enum.OnboardingStep {
	if m.FirstName == nil || *m.FirstName == "" {
		return enum.OnboardingStepName
	}
	return enum.OnboardingStepDone
}

func toMe(m *model.User, status OnboardingStatus) Me {
	return Me{
		ID: m.ID, Email: contactEmailOf(m), Phone: m.Phone, Status: enum.MemberStatus(m.Status), FirstName: m.FirstName,
		TimeZone: m.TimeZone, Locale: localeOf(m.Locale), OnboardingCompletedAt: m.OnboardingCompletedAt, Onboarding: status,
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
