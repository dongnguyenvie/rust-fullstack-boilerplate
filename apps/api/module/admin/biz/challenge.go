package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/component/audit"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/module/admin/model"
)

// accountReader loads the admin a challenge names.
type accountReader interface {
	// AccountByID returns nil, nil for an unknown account.
	AccountByID(ctx context.Context, id string) (*model.Account, error)
}

// failureStore counts failed passwords and TOTP codes (ACC-83, ADM-15).
type failureStore interface {
	// CountFailure adds one failed password or TOTP in one statement (ADM-15) and returns the new
	// count: it restarts at 1 when the window started at or before windowFloor (or never).
	CountFailure(ctx context.Context, id string, now, windowFloor time.Time) (int, error)
	// Lock locks the account until until and clears the failure count.
	Lock(ctx context.Context, id string, until, at time.Time) error
}

// stepStore claims TOTP time steps.
type stepStore interface {
	// ClaimTotpStep stores step as the last accepted TOTP step when it is later than the stored
	// one; false when it is not, which refuses a replayed code (ACC-82).
	ClaimTotpStep(ctx context.Context, id string, step int64) (bool, error)
}

// signChallenge carries the purpose in the SessionID claim: a challenge has no session.
func signChallenge(d Deps, adminID string, purpose model.ChallengePurpose) (string, error) {
	t, err := d.Tokens.Issue(tokenprovider.Claims{
		Subject: adminID, SessionID: string(purpose), Audience: model.ChallengeAudience, IssuedAt: d.Clock.Now(),
	}, model.ChallengeTTL)
	return t.Value, err
}

func adminForChallenge(ctx context.Context, d Deps, store accountReader, challenge string, purpose model.ChallengePurpose) (*model.Account, error) {
	claims, err := d.Tokens.Parse(challenge, model.ChallengeAudience)
	if err != nil || claims.SessionID != string(purpose) {
		return nil, model.ErrChallengeExpired
	}
	admin, err := store.AccountByID(ctx, claims.Subject)
	if err != nil {
		return nil, apperror.Internal(err)
	}
	if admin == nil || admin.Status != string(enum.AdminStatusActive) {
		return nil, model.ErrChallengeExpired
	}
	return admin, nil
}

func assertNotLocked(d Deps, a *model.Account) error {
	if a.LockedUntil != nil && a.LockedUntil.After(d.Clock.Now()) {
		return model.Locked(*a.LockedUntil)
	}
	return nil
}

// claimCode checks an authenticator code and claims its time step (ACC-82): a code for the last
// accepted step or an earlier one is refused like a wrong code.
func claimCode(ctx context.Context, d Deps, store stepStore, adminID, secret, code string) (bool, error) {
	step, ok := verifyCode(secret, code, d.Clock.Now())
	if !ok {
		return false, nil
	}
	claimed, err := store.ClaimTotpStep(ctx, adminID, step)
	if err != nil {
		return false, apperror.Internal(err)
	}
	return claimed, nil
}

// registerFailure counts a failed password or TOTP (ACC-83) atomically (ADM-15), locks at the
// limit and returns the refusal to send.
func registerFailure(ctx context.Context, d Deps, store failureStore, admin *model.Account, step string) error {
	now := d.Clock.Now()
	failed, err := store.CountFailure(ctx, admin.ID, now, now.Add(-model.FailureWindow))
	if err != nil {
		return apperror.Internal(err)
	}
	locked := failed >= model.MaxFailures
	var lockedUntil time.Time
	if locked {
		lockedUntil = now.Add(model.LockDuration)
		if err := store.Lock(ctx, admin.ID, lockedUntil, now); err != nil {
			return apperror.Internal(err)
		}
	}
	action := model.ActionSignInFailed
	if locked {
		action = model.ActionLocked
	}
	_ = recordAudit(ctx, d, audit.Event{
		ActorID: admin.ID, EntityID: admin.ID, Action: action,
		AfterState: map[string]any{"step": step, "failedAttempts": failed},
	})
	switch {
	case locked:
		d.Log.WarnContext(ctx, "admin_locked", "adminId", admin.ID)
		return model.Locked(lockedUntil)
	case step == "password":
		return model.ErrInvalidCredentials
	default:
		return model.ErrInvalidTotp
	}
}
