package biz

import (
	"context"
	"math"
	"time"

	"api/internal/enum"
	"api/module/users/model"
)

// CompleteOnboardingStore is what finishing onboarding needs from storage.
type CompleteOnboardingStore interface {
	MyAccountStore
	// InTx runs fn in a transaction (a savepoint inside one).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// CompleteOnboarding sets ACTIVE if still ONBOARDING and not completed; false otherwise.
	CompleteOnboarding(ctx context.Context, id string, now time.Time) (bool, error)
}

// CompleteOnboarding is PRO-9: every step done plus the current consent → ACTIVE.
type CompleteOnboarding struct {
	store CompleteOnboardingStore
	d     Deps
	me    *MyAccount
}

// NewCompleteOnboarding returns the use case.
func NewCompleteOnboarding(store CompleteOnboardingStore, d Deps) *CompleteOnboarding {
	return &CompleteOnboarding{store: store, d: d, me: NewMyAccount(store, d)}
}

// Run activates the member and returns the account.
func (u *CompleteOnboarding) Run(ctx context.Context, userID string) (Me, error) {
	m, err := u.me.Member(ctx, userID)
	if err != nil {
		return Me{}, err
	}
	if m.OnboardingCompletedAt != nil {
		return u.me.Run(ctx, userID)
	}
	status, err := u.me.Status(ctx, m)
	if err != nil {
		return Me{}, err
	}
	if status.NextStep != enum.OnboardingStepDone {
		return Me{}, model.ErrOnboardingIncomplete.WithExtra("nextStep", status.NextStep)
	}
	has, err := u.d.Accounts.HasCurrentConsent(ctx, userID)
	if err != nil {
		return Me{}, err
	}
	if !has {
		return Me{}, model.ErrOnboardingIncomplete.WithExtra("consentRequired", true)
	}
	now := u.d.Clock.Now()
	var done bool
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if done, err = u.store.CompleteOnboarding(ctx, userID, now); err != nil || !done {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicOnboarded, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return Me{}, err
	}
	if done {
		photos, err := u.d.Photos.CountActive(ctx, userID)
		if err != nil {
			u.d.Log.WarnContext(ctx, "users: photo count for analytics", "err", err)
		}
		u.d.Analytics.Capture(userID, "onboarding_completed", map[string]any{
			"photo_count": photos, "seconds_since_sign_up": max(0, int(math.Round(now.Sub(m.CreatedAt).Seconds()))),
		})
	}
	return u.me.Run(ctx, userID)
}
