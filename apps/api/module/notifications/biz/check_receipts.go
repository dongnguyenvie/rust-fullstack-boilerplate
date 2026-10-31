package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/component/push"
	"api/component/queue"
	"api/module/notifications/model"
)

// CheckReceiptsStore is what checking receipts needs from storage.
type CheckReceiptsStore interface {
	DisableTokens(ctx context.Context, tokens []string, at time.Time) error
}

// CheckReceipts is NTF-10: a receipt error DeviceNotRegistered disables the token.
type CheckReceipts struct {
	store CheckReceiptsStore
	d     Deps
}

// NewCheckReceipts returns the use case.
func NewCheckReceipts(store CheckReceiptsStore, d Deps) *CheckReceipts {
	return &CheckReceipts{store: store, d: d}
}

// Handle is the model.JobReceipts handler.
func (u *CheckReceipts) Handle(ctx context.Context, job queue.Job) error {
	var r model.ReceiptsJob
	if err := json.Unmarshal(job.Payload, &r); err != nil {
		return queue.Permanent(err)
	}
	ids := make([]string, len(r.Tickets))
	tokenOf := make(map[string]string, len(r.Tickets))
	for i, t := range r.Tickets {
		ids[i] = t.ID
		tokenOf[t.ID] = t.Token
	}
	receipts, err := u.d.Push.Receipts(ctx, ids)
	if err != nil {
		return err
	}
	var dead []string
	for id, rc := range receipts {
		switch {
		case rc.OK:
		case rc.Error == push.ErrorDeviceNotRegistered:
			dead = append(dead, tokenOf[id])
		default:
			u.d.Log.WarnContext(ctx, "expo push receipt error", "error", rc.Error, "message", rc.Message)
		}
	}
	if len(dead) == 0 {
		return nil
	}
	return u.store.DisableTokens(ctx, dead, u.d.Clock.Now())
}
