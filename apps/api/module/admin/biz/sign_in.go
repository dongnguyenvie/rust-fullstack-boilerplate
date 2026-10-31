package biz

import (
	"context"
	"sync"

	"api/common/apperror"
	"api/component/audit"
	"api/internal/enum"
	"api/module/admin/model"
)

// SignInStore is what sign-in step 1 needs from storage.
type SignInStore interface {
	// AccountByEmail returns nil, nil for an unknown account.
	AccountByEmail(ctx context.Context, email string) (*model.Account, error)
	failureStore
}

// SignInResult is step 1 of the sign-in.
type SignInResult struct {
	TotpRequired      bool
	TotpSetupRequired bool
	MustChange        bool
	ChallengeID       string
}

// SignIn checks the password and returns the challenge for the TOTP step (ACC-80..83).
type SignIn struct {
	store     SignInStore
	d         Deps
	dummyOnce sync.Once
	dummy     string
}

// NewSignIn returns the use case.
func NewSignIn(store SignInStore, d Deps) *SignIn { return &SignIn{store: store, d: d} }

func (u *SignIn) dummyHash() string {
	u.dummyOnce.Do(func() {
		tok, _ := randomToken()
		u.dummy, _ = u.d.Hasher.Hash(tok)
	})
	return u.dummy
}

// Run checks the password. An unknown, disabled or wrong account all answer INVALID_CREDENTIALS
// after the same work (no account probing).
func (u *SignIn) Run(ctx context.Context, email, password string) (SignInResult, error) {
	email = normalizeEmail(email)
	admin, err := u.store.AccountByEmail(ctx, email)
	if err != nil {
		return SignInResult{}, apperror.Internal(err)
	}
	if admin == nil || admin.Status != string(enum.AdminStatusActive) {
		_, _ = u.d.Hasher.Verify(password, u.dummyHash())
		e := audit.Event{Action: model.ActionSignInFailed, AfterState: map[string]string{"reason": "unknown_account"}}
		if admin != nil {
			e.EntityID, e.AfterState = admin.ID, map[string]string{"reason": "disabled"}
		}
		_ = recordAudit(ctx, u.d, e)
		return SignInResult{}, model.ErrInvalidCredentials
	}
	if err := assertNotLocked(u.d, admin); err != nil {
		return SignInResult{}, err
	}
	if ok, _ := u.d.Hasher.Verify(password, admin.PasswordHash); !ok {
		return SignInResult{}, registerFailure(ctx, u.d, u.store, admin, "password")
	}
	purpose := model.PurposeVerify
	if !admin.TotpEnrolled() {
		purpose = model.PurposeEnrol
	}
	challenge, err := signChallenge(u.d, admin.ID, purpose)
	if err != nil {
		return SignInResult{}, apperror.Internal(err)
	}
	return SignInResult{
		TotpRequired: true, TotpSetupRequired: purpose == model.PurposeEnrol,
		MustChange: admin.MustChangePassword, ChallengeID: challenge,
	}, nil
}
