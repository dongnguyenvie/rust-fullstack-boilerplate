package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"api/component/push"
	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
)

// callRingTTL is how long an incoming-call push lives (CHA-110, CHA-116): the ringing lasts 30 s.
const callRingTTL = 30 * time.Second

// DeliverPushStore is what delivering a push needs from storage.
type DeliverPushStore interface {
	GetPreferencesStore
	ActiveTokens(ctx context.Context, userID string) ([]model.PushToken, error)
	// DisableTokens marks tokens of dead devices.
	DisableTokens(ctx context.Context, tokens []string, at time.Time) error
}

// DeliverPush is the worker side of NTF-1. It re-checks the quiet rules at send time, builds the
// localized payload and hands it to Expo; receipts are checked later (NTF-10). A skipped push is
// not an error and is not retried; a transport failure is, so the queue retries.
type DeliverPush struct {
	store DeliverPushStore
	d     Deps
	gate  *PushGate
}

// NewDeliverPush returns the use case.
func NewDeliverPush(store DeliverPushStore, d Deps) *DeliverPush {
	return &DeliverPush{store: store, d: d, gate: NewPushGate(d)}
}

// Handle is the model.JobPush handler.
func (u *DeliverPush) Handle(ctx context.Context, job queue.Job) error {
	var j model.PushJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	_, err := u.Run(ctx, j)
	return err
}

// Run sends one push and reports whether Expo accepted at least one message.
func (u *DeliverPush) Run(ctx context.Context, j model.PushJob) (bool, error) {
	pc, ok, err := u.gate.Allow(ctx, j)
	if err != nil || !ok {
		return false, err
	}
	if prefs, found, err := u.store.GetPreferences(ctx, j.RecipientID); err != nil {
		return false, err
	} else if found && !prefs.Enabled(j.Type) {
		return false, nil
	}
	tokens, err := u.store.ActiveTokens(ctx, j.RecipientID)
	if err != nil {
		return false, err
	}
	var valid []model.PushToken
	for _, t := range tokens {
		if IsExpoToken(t.Token) {
			valid = append(valid, t)
		}
	}
	if len(valid) == 0 {
		return false, nil
	}

	count := 1
	if j.Type == enum.NotificationTypeNewMessage {
		count = u.burstCount(ctx, j)
	}
	text := model.PushTextFor(j.Type, pc.RecipientLocale, model.PushTextInput{Name: pc.ActorName, Text: j.Text, Count: count, Approved: pc.Approved})
	badge := u.gate.Badge(ctx, j.RecipientID)
	data := map[string]any{
		"type": j.Type, "matchId": nilIfEmpty(j.MatchID), "conversationId": nilIfEmpty(j.ConversationID),
		"callId": nilIfEmpty(j.CallID), "verificationRequestId": nilIfEmpty(j.VerificationRequestID),
		"url": model.DeepLink(j.Type, j.MatchID, j.ConversationID, j.CallID),
	}
	msgs := make([]push.Message, len(valid))
	for i, t := range valid {
		msgs[i] = push.Message{To: t.Token, Title: text.Title, Body: text.Body, Data: data, Sound: "default", Badge: badge}
		switch j.Type {
		case enum.NotificationTypeIncomingCall:
			ttl := int(callRingTTL / time.Second)
			msgs[i].ChannelID, msgs[i].Priority, msgs[i].TTL = "calls", "high", &ttl
		case enum.NotificationTypeNewMessage:
			// NTF-3: a burst in one conversation replaces the earlier notification.
			msgs[i].CollapseID = j.ConversationID
		}
	}
	tickets, err := u.d.Push.Send(ctx, msgs)
	if err != nil {
		return false, err
	}
	var sent []model.TicketRef
	var dead []string
	for i, t := range tickets {
		switch {
		case t.OK:
			sent = append(sent, model.TicketRef{ID: t.ID, Token: msgs[i].To})
		case t.Error == push.ErrorDeviceNotRegistered:
			dead = append(dead, msgs[i].To)
		default:
			u.d.Log.WarnContext(ctx, "expo rejected a push", "type", j.Type, "message", t.Message)
		}
	}
	if len(dead) > 0 {
		if err := u.store.DisableTokens(ctx, dead, u.d.Clock.Now()); err != nil {
			return false, err
		}
	}
	if len(sent) > 0 {
		payload, _ := json.Marshal(model.ReceiptsJob{Tickets: sent})
		if _, err := u.d.Jobs.EnqueueIn(ctx, model.ReceiptsDelay, model.JobReceipts, payload); err != nil {
			u.d.Log.WarnContext(ctx, "scheduling push receipts failed", "err", err)
		}
	}
	return len(sent) > 0, nil
}

// burstCount is NTF-3: how many message pushes this conversation got in the current window, this
// one included. It fails open to 1.
func (u *DeliverPush) burstCount(ctx context.Context, j model.PushJob) int {
	n, err := u.d.Cache.Incr(ctx, fmt.Sprintf("ntf:msg:%s:%s", j.RecipientID, j.ConversationID), model.MessageCollapseWindow)
	if err != nil {
		return 1
	}
	return int(n)
}

func nilIfEmpty(s string) any {
	if s == "" {
		return nil
	}
	return s
}
