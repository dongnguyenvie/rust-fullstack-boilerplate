package biz

import (
	"context"
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"api/component/queue"
	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/model"
)

// DeletionStore changes the account status for delete and restore (ACC-60..64).
type DeletionStore interface {
	// MarkDeleted sets DELETED, keeping the previous status so a suspension or ban survives a
	// restore; false when the member is missing or already deleted.
	MarkDeleted(ctx context.Context, userID string, now, purgeAfter time.Time, reason *string) (bool, error)
	// MarkDeletedUnderage blocks the identity hashes until blockUntil and deletes the account
	// with an immediate purge, in one transaction.
	MarkDeletedUnderage(ctx context.Context, userID string, hashes []string, blockUntil, now time.Time) error
	// AppleGrantOf returns the stored Apple grant of the member, if any.
	AppleGrantOf(ctx context.Context, userID string) (refreshTokenEnc, clientID string, ok bool, err error)
	// Restore sets status back on a deleted, not purged account; false when it is not.
	Restore(ctx context.Context, userID, status string) (bool, error)
	// OverduePurges are deleted accounts past purgeAfter before `before` and not purged, oldest first.
	OverduePurges(ctx context.Context, before time.Time, limit int) ([]model.User, error)
}

// AccountDeletion is when the account was deleted and when the purge removes it (ACC-61).
type AccountDeletion struct {
	DeletedAt time.Time `json:"deletedAt"`
	PurgeAt   time.Time `json:"purgeAt"`
}

type purgeJob struct {
	UserID string `json:"userId"`
}

type appleRevokeJob struct {
	RefreshTokenEnc string `json:"refreshTokenEnc"`
	ClientID        string `json:"clientId"`
}

func purgeJobID(userID string, at time.Time) string {
	return "purge:" + userID + ":" + strconv.FormatInt(at.UnixMilli(), 10)
}

// DeleteAccount is ACC-60: no OTP or password; allowed for suspended and banned accounts (ACC-64).
// The data stays 30 days for a restore, then the delayed purge removes it.
func (s *Service) DeleteAccount(ctx context.Context, userID string, reason *string) (AccountDeletion, error) {
	now := s.Clock.Now()
	purgeAfter := now.Add(model.DeletionGraceDays * 24 * time.Hour)
	var why *string
	if reason != nil && strings.TrimSpace(*reason) != "" {
		r := strings.TrimSpace(*reason)
		why = &r
	}
	err := s.Store.InTx(ctx, func(ctx context.Context) error {
		ok, err := s.Store.MarkDeleted(ctx, userID, now, purgeAfter, why)
		if err != nil {
			return err
		}
		if !ok {
			return model.ErrNotFound
		}
		return s.Events.Publish(ctx, model.TopicDeleted, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return AccountDeletion{}, err
	}
	// ACC-39: the validator refuses a deleted member at once; the sessions end here.
	if err := s.Accounts.RevokeAllSessions(ctx, userID); err != nil {
		return AccountDeletion{}, err
	}
	s.afterDeletion(ctx, userID, purgeAfter)
	s.Analytics.Capture(userID, "account_deleted", map[string]any{})
	s.Log.InfoContext(ctx, "account_deleted", "userId", userID)
	return AccountDeletion{DeletedAt: now, PurgeAt: purgeAfter}, nil
}

// deleteUnderage is P1.2: deleted at once, purged now, identities blocked for 365 days.
func (s *Service) deleteUnderage(ctx context.Context, userID string, identities []model.Identity) error {
	hashes, err := s.underageHashes(identities)
	if err != nil {
		return err
	}
	now := s.Clock.Now()
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		if err := s.Store.MarkDeletedUnderage(ctx, userID, hashes, now.Add(model.UnderageBlockDays*24*time.Hour), now); err != nil {
			return err
		}
		return s.Events.Publish(ctx, model.TopicDeleted, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return err
	}
	if err := s.Accounts.RevokeAllSessions(ctx, userID); err != nil {
		return err
	}
	s.afterDeletion(ctx, userID, now)
	s.Log.InfoContext(ctx, "account_deleted_underage", "userId", userID)
	return nil
}

func (s *Service) afterDeletion(ctx context.Context, userID string, purgeAt time.Time) {
	if err := s.schedulePurge(ctx, userID, purgeAt); err != nil {
		// The hourly sweep re-enqueues it (ACC-108).
		s.Log.WarnContext(ctx, "users: purge not scheduled", "userId", userID, "err", err)
	}
	if enc, clientID, ok, err := s.Store.AppleGrantOf(ctx, userID); err != nil {
		s.Log.WarnContext(ctx, "users: apple grant lookup failed", "err", err)
	} else if ok {
		s.scheduleAppleRevoke(ctx, enc, clientID)
	}
}

// RestoreAccount is ACC-62: redeems the token of the ACCOUNT_PENDING_DELETION sign-in error, sets
// the status back (ACTIVE, or ONBOARDING if it never finished; a suspension or ban comes back)
// and opens a session. Matches ended by the deletion stay ended.
func (s *Service) RestoreAccount(ctx context.Context, token string, device authport.DeviceInput, meta authport.ClientMeta) (authport.AuthPayload, error) {
	userID, ok, err := s.Accounts.RedeemRestoreToken(ctx, token)
	if err != nil {
		return authport.AuthPayload{}, err
	}
	if !ok {
		return authport.AuthPayload{}, model.ErrRestoreUnavailable
	}
	now := s.Clock.Now()
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil {
		return authport.AuthPayload{}, err
	}
	if u == nil || u.Status != string(enum.MemberStatusDeleted) || u.PurgedAt != nil || u.PurgeAfter == nil || !u.PurgeAfter.After(now) {
		return authport.AuthPayload{}, model.ErrRestoreUnavailable
	}
	status := string(enum.MemberStatusOnboarding)
	if u.OnboardingCompletedAt != nil {
		status = string(enum.MemberStatusActive)
	}
	if prev := u.StatusBeforeDeletion; prev != nil && (*prev == string(enum.MemberStatusSuspended) || *prev == string(enum.MemberStatusBanned)) {
		status = *prev
	}
	if status == string(enum.MemberStatusBanned) {
		return authport.AuthPayload{}, model.ErrAccountBanned
	}
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		restored, err := s.Store.Restore(ctx, userID, status)
		if err != nil {
			return err
		}
		if !restored {
			return model.ErrRestoreUnavailable
		}
		return s.Events.Publish(ctx, model.TopicRestored, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return authport.AuthPayload{}, err
	}
	if err := s.Jobs.Cancel(ctx, purgeJobID(userID, *u.PurgeAfter)); err != nil {
		s.Log.WarnContext(ctx, "purge job cancel failed", "userId", userID, "err", err)
	}
	s.Log.InfoContext(ctx, "account_restored", "userId", userID)
	if status == string(enum.MemberStatusSuspended) && (u.SuspendedUntil == nil || u.SuspendedUntil.After(now)) {
		var until any
		if u.SuspendedUntil != nil {
			until = u.SuspendedUntil.UTC()
		}
		return authport.AuthPayload{}, model.ErrAccountSuspended.WithExtra("until", until)
	}
	return s.Accounts.StartSession(ctx, userID, device, meta)
}

// schedulePurge is the delayed job at purgeAt; the job re-checks the row, so a stale one is harmless.
func (s *Service) schedulePurge(ctx context.Context, userID string, at time.Time) error {
	raw, err := json.Marshal(purgeJob{UserID: userID})
	if err != nil {
		return err
	}
	_, err = s.Jobs.EnqueueIn(ctx, max(0, at.Sub(s.Clock.Now())), model.JobPurgeAccount, raw, queue.WithID(purgeJobID(userID, at)))
	return err
}

// scheduleAppleRevoke is queued so a failing Apple call is retried and never blocks (ACC-63).
func (s *Service) scheduleAppleRevoke(ctx context.Context, refreshTokenEnc, clientID string) {
	raw, err := json.Marshal(appleRevokeJob{RefreshTokenEnc: refreshTokenEnc, ClientID: clientID})
	if err == nil {
		_, err = s.Jobs.Enqueue(ctx, model.JobRevokeAppleGrant, raw)
	}
	if err != nil {
		s.Log.WarnContext(ctx, "apple revoke enqueue failed", "err", err)
	}
}

// RunAppleRevoke is the users.revoke-apple-grant job.
func (s *Service) RunAppleRevoke(ctx context.Context, payload []byte) error {
	var j appleRevokeJob
	if err := json.Unmarshal(payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return s.Accounts.RevokeAppleGrant(ctx, j.RefreshTokenEnc, j.ClientID)
}

// RequeueOverduePurges is ACC-108: re-enqueues purges lost by the queue (restart, retries used
// up) for accounts past purgeAfter by more than an hour. A duplicate is harmless.
func (s *Service) RequeueOverduePurges(ctx context.Context) (int, error) {
	overdue, err := s.Store.OverduePurges(ctx, s.Clock.Now().Add(-time.Hour), 500)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, u := range overdue {
		if u.PurgeAfter == nil {
			continue
		}
		if err := s.schedulePurge(ctx, u.ID, *u.PurgeAfter); err != nil {
			return n, err
		}
		n++
	}
	return n, nil
}
