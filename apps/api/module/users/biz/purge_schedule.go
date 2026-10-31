package biz

import (
	"context"
	"encoding/json"
	"strconv"
	"time"

	"api/component/queue"
	"api/module/users/model"
)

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

// purgeScheduler queues the delayed purge and the Apple revoke; deletion, restore and the sweep
// share it.
type purgeScheduler struct{ d Deps }

// schedulePurge is the delayed job at purgeAt; the job re-checks the row, so a stale one is harmless.
func (p purgeScheduler) schedulePurge(ctx context.Context, userID string, at time.Time) error {
	raw, err := json.Marshal(purgeJob{UserID: userID})
	if err != nil {
		return err
	}
	_, err = p.d.Jobs.EnqueueIn(ctx, max(0, at.Sub(p.d.Clock.Now())), model.JobPurgeAccount, raw, queue.WithID(purgeJobID(userID, at)))
	return err
}

// scheduleAppleRevoke is queued so a failing Apple call is retried and never blocks (ACC-63).
func (p purgeScheduler) scheduleAppleRevoke(ctx context.Context, refreshTokenEnc, clientID string) {
	raw, err := json.Marshal(appleRevokeJob{RefreshTokenEnc: refreshTokenEnc, ClientID: clientID})
	if err == nil {
		_, err = p.d.Jobs.Enqueue(ctx, model.JobRevokeAppleGrant, raw)
	}
	if err != nil {
		p.d.Log.WarnContext(ctx, "apple revoke enqueue failed", "err", err)
	}
}

// afterDeletion queues the purge and gives an Apple grant back.
func (p purgeScheduler) afterDeletion(ctx context.Context, userID string, purgeAt time.Time) {
	if err := p.schedulePurge(ctx, userID, purgeAt); err != nil {
		// The hourly sweep re-enqueues it (ACC-108).
		p.d.Log.WarnContext(ctx, "users: purge not scheduled", "userId", userID, "err", err)
	}
	if enc, clientID, ok, err := p.d.Identities.AppleGrantOf(ctx, userID); err != nil {
		p.d.Log.WarnContext(ctx, "users: apple grant lookup failed", "err", err)
	} else if ok {
		p.scheduleAppleRevoke(ctx, enc, clientID)
	}
}
