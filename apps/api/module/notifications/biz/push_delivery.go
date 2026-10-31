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
	"api/module/notifications/port"
)

// callRingTTL is how long an incoming-call push lives (CHA-110, CHA-116): the ringing lasts 30 s.
const callRingTTL = 30 * time.Second

type receiptsJob struct {
	Tickets []ticketRef `json:"tickets"`
}

type ticketRef struct {
	ID    string `json:"id"`
	Token string `json:"token"`
}

// HandlePush is the JobPush handler: the worker side of NTF-1. It re-checks the quiet rules at send
// time, builds the localized payload and hands it to Expo; receipts are checked later (NTF-10). A
// skipped push is not an error and is not retried; a transport failure is, so the queue retries.
func (s *Service) HandlePush(ctx context.Context, job queue.Job) error {
	var j port.PushJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	_, err := s.Deliver(ctx, j)
	return err
}

// Deliver sends one push and reports whether Expo accepted at least one message.
func (s *Service) Deliver(ctx context.Context, j port.PushJob) (bool, error) {
	pc, ok, err := s.gate.Allow(ctx, j)
	if err != nil || !ok {
		return false, err
	}
	if prefs, found, err := s.store.GetPreferences(ctx, j.RecipientID); err != nil {
		return false, err
	} else if found && !prefs.Enabled(j.Type) {
		return false, nil
	}
	tokens, err := s.store.ActiveTokens(ctx, j.RecipientID)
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
		count = s.burstCount(ctx, j)
	}
	text := model.PushTextFor(j.Type, pc.RecipientLocale, model.PushTextInput{Name: pc.ActorName, Text: j.Text, Count: count, Approved: pc.Approved})
	badge, _ := s.gate.Badge(ctx, j.RecipientID)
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
	tickets, err := s.push.Send(ctx, msgs)
	if err != nil {
		return false, err
	}
	var sent []ticketRef
	var dead []string
	for i, t := range tickets {
		switch {
		case t.OK:
			sent = append(sent, ticketRef{ID: t.ID, Token: msgs[i].To})
		case t.Error == push.ErrorDeviceNotRegistered:
			dead = append(dead, msgs[i].To)
		default:
			s.log.WarnContext(ctx, "expo rejected a push", "type", j.Type, "message", t.Message)
		}
	}
	if len(dead) > 0 {
		if err := s.store.DisableTokens(ctx, dead, s.clock.Now()); err != nil {
			return false, err
		}
	}
	if len(sent) > 0 {
		payload, _ := json.Marshal(receiptsJob{Tickets: sent})
		if _, err := s.jobs.EnqueueIn(ctx, model.ReceiptsDelay, JobReceipts, payload); err != nil {
			s.log.WarnContext(ctx, "scheduling push receipts failed", "err", err)
		}
	}
	return len(sent) > 0, nil
}

// burstCount is NTF-3: how many message pushes this conversation got in the current window, this
// one included. It fails open to 1.
func (s *Service) burstCount(ctx context.Context, j port.PushJob) int {
	n, err := s.cache.Incr(ctx, fmt.Sprintf("ntf:msg:%s:%s", j.RecipientID, j.ConversationID), model.MessageCollapseWindow)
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

// HandleReceipts is the JobReceipts handler (NTF-10): a receipt error DeviceNotRegistered disables
// the token.
func (s *Service) HandleReceipts(ctx context.Context, job queue.Job) error {
	var r receiptsJob
	if err := json.Unmarshal(job.Payload, &r); err != nil {
		return queue.Permanent(err)
	}
	ids := make([]string, len(r.Tickets))
	tokenOf := make(map[string]string, len(r.Tickets))
	for i, t := range r.Tickets {
		ids[i] = t.ID
		tokenOf[t.ID] = t.Token
	}
	receipts, err := s.push.Receipts(ctx, ids)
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
			s.log.WarnContext(ctx, "expo push receipt error", "error", rc.Error, "message", rc.Message)
		}
	}
	if len(dead) == 0 {
		return nil
	}
	return s.store.DisableTokens(ctx, dead, s.clock.Now())
}

// HandlePurgeTokens is the daily JobPurgeTokens handler.
func (s *Service) HandlePurgeTokens(ctx context.Context, _ queue.Job) error {
	_, err := s.PurgeStaleTokens(ctx)
	return err
}
