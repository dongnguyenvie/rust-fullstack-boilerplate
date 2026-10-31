package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"api/component/pubsub"
	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
	"api/module/notifications/port"
)

// Listen subscribes to the topics of events_in.go and turns each into the queued push or the token
// cleanup it asks for (NTF-1, NTF-9). It returns when the pubsub is closed.
func (s *Service) Listen(ctx context.Context) error {
	handlers := map[string]func(context.Context, []byte){
		model.TopicSignedOut:           s.on(s.onSignedOut),
		model.TopicSignedOutEverywhere: s.on(s.onUserEvent(false)),
		model.TopicUserDeleted:         s.on(s.onUserEvent(false)),
		model.TopicUserPurged:          s.on(s.onUserEvent(true)),
		model.TopicMatchCreated:        s.on(s.onMatchCreated),
		model.TopicMatchExtended:       s.on(s.onMatchExtended),
		model.TopicMessageSent:         s.on(s.onMessageSent),
		model.TopicCallRinging:         s.on(s.onCall(enum.NotificationTypeIncomingCall, "call")),
		model.TopicCallMissed:          s.on(s.onCall(enum.NotificationTypeMissedCall, "missed-call")),
		model.TopicSuperLiked:          s.on(s.onSuperLiked),
		model.TopicVerificationDecided: s.on(s.onVerificationDecided),
	}
	for topic, h := range handlers {
		sub, err := s.pubsub.Subscribe(ctx, topic)
		if err != nil {
			return fmt.Errorf("subscribe %s: %w", topic, err)
		}
		go func(sub pubsub.Subscription, h func(context.Context, []byte)) {
			for m := range sub.C() {
				h(ctx, m.Payload)
			}
		}(sub, h)
	}
	return nil
}

// on decodes a payload into T for a typed handler; a malformed payload is logged and dropped.
func on[T any](s *Service, h func(context.Context, T)) func(context.Context, []byte) {
	return func(ctx context.Context, raw []byte) {
		var ev T
		if err := json.Unmarshal(raw, &ev); err != nil {
			s.log.WarnContext(ctx, "notifications: bad event payload", "err", err)
			return
		}
		h(ctx, ev)
	}
}

func (s *Service) on(h any) func(context.Context, []byte) {
	switch f := h.(type) {
	case func(context.Context, model.SignedOutEvent):
		return on(s, f)
	case func(context.Context, model.UserEvent):
		return on(s, f)
	case func(context.Context, model.MatchCreatedEvent):
		return on(s, f)
	case func(context.Context, model.MatchExtendedEvent):
		return on(s, f)
	case func(context.Context, model.MessageSentEvent):
		return on(s, f)
	case func(context.Context, model.CallEvent):
		return on(s, f)
	case func(context.Context, model.SwipeEvent):
		return on(s, f)
	case func(context.Context, model.VerificationDecidedEvent):
		return on(s, f)
	}
	panic("notifications: unsupported event handler")
}

func (s *Service) onSignedOut(ctx context.Context, e model.SignedOutEvent) {
	s.dropTokens(ctx, e.UserID, e.DeviceID)
}

// onUserEvent drops the member's tokens; a purge also drops their settings and marketing data (MKT-6).
func (s *Service) onUserEvent(purge bool) func(context.Context, model.UserEvent) {
	return func(ctx context.Context, e model.UserEvent) {
		s.dropTokens(ctx, e.UserID, "")
		if !purge {
			return
		}
		if err := s.store.DeletePreferences(ctx, e.UserID); err != nil {
			s.log.ErrorContext(ctx, "dropping preferences failed", "user", e.UserID, "err", err)
		}
		if err := s.store.DeleteUserMarketing(ctx, e.UserID); err != nil {
			s.log.ErrorContext(ctx, "dropping marketing data failed", "user", e.UserID, "err", err)
		}
	}
}

// onMatchCreated: both members get new_match (the job id keeps it to once each, P5.4).
func (s *Service) onMatchCreated(ctx context.Context, e model.MatchCreatedEvent) {
	for _, p := range [][2]string{{e.UserLowID, e.UserHighID}, {e.UserHighID, e.UserLowID}} {
		s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeNewMatch, RecipientID: p[0], ActorID: p[1], MatchID: e.MatchID},
			fmt.Sprintf("match-%s-%s", e.MatchID, p[0]), 0)
	}
	if e.ExpiresAt != nil {
		s.scheduleExpiryReminders(ctx, e.MatchID, e.UserLowID, e.UserHighID, *e.ExpiresAt)
	}
}

// onMatchExtended: MAT-65, a new reminder for the new expiry; the one queued for the old time skips itself.
func (s *Service) onMatchExtended(ctx context.Context, e model.MatchExtendedEvent) {
	s.scheduleExpiryReminders(ctx, e.MatchID, e.UserLowID, e.UserHighID, e.ExpiresAt)
}

// scheduleExpiryReminders: match_expiring to both members 3 h before the expiry, once per expiry time.
func (s *Service) scheduleExpiryReminders(ctx context.Context, matchID, low, high string, expiresAt time.Time) {
	delay := expiresAt.Add(-model.MatchExpiryReminderLead).Sub(s.clock.Now())
	if delay <= 0 {
		return
	}
	at := expiresAt.UnixMilli()
	for _, p := range [][2]string{{low, high}, {high, low}} {
		s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeMatchExpiring, RecipientID: p[0], ActorID: p[1], MatchID: matchID, ExpiresAtMs: at},
			fmt.Sprintf("match-expiring-%s-%s-%d", matchID, p[0], at), delay)
	}
}

func (s *Service) onMessageSent(ctx context.Context, e model.MessageSentEvent) {
	text := ""
	if e.Text != nil {
		text = truncate(*e.Text, model.PreviewMax)
	}
	s.enqueue(ctx, port.PushJob{
		Type: enum.NotificationTypeNewMessage, RecipientID: e.RecipientID, ActorID: e.SenderID,
		MatchID: e.MatchID, ConversationID: e.ConversationID, Text: text,
	}, "message-"+e.MessageID, 0)
}

// onCall: CHA-116 (the job checks the call still rings when it runs) and CHA-117.
func (s *Service) onCall(t enum.NotificationType, prefix string) func(context.Context, model.CallEvent) {
	return func(ctx context.Context, e model.CallEvent) {
		s.enqueue(ctx, port.PushJob{Type: t, RecipientID: e.CalleeID, ActorID: e.CallerID, ConversationID: e.ConversationID, CallID: e.CallID},
			prefix+"-"+e.CallID, 0)
	}
}

// onSuperLiked is NTF-4. A super like that completed a match is covered by new_match; one push per
// sender-receiver pair for good, and at most ten per receiver per day.
func (s *Service) onSuperLiked(ctx context.Context, e model.SwipeEvent) {
	if e.MatchID != nil {
		return
	}
	// Fail open: when the cache is down the push is sent and the worker still checks the rest.
	if n, err := s.cache.Incr(ctx, fmt.Sprintf("ntf:sl:pair:%s:%s", e.SwiperID, e.TargetID), model.SuperLikePairTTL); err == nil && n > 1 {
		return
	}
	day := s.clock.Now().Format("2006-01-02")
	if n, err := s.cache.Incr(ctx, fmt.Sprintf("ntf:sl:day:%s:%s", e.TargetID, day), 24*time.Hour); err == nil && n > model.SuperLikePerDay {
		return
	}
	s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeSuperLike, RecipientID: e.TargetID, ActorID: e.SwiperID}, "super-like-"+e.SwipeID, 0)
}

// onVerificationDecided is NTF-27: the actor is the member themself.
func (s *Service) onVerificationDecided(ctx context.Context, e model.VerificationDecidedEvent) {
	s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeVerificationDecided, RecipientID: e.UserID, ActorID: e.UserID, VerificationRequestID: e.RequestID},
		"verification-"+e.RequestID, 0)
}

func (s *Service) enqueue(ctx context.Context, job port.PushJob, id string, delay time.Duration) {
	payload, err := json.Marshal(job)
	if err == nil {
		if delay > 0 {
			_, err = s.jobs.EnqueueIn(ctx, delay, JobPush, payload, queue.WithID(id))
		} else {
			_, err = s.jobs.Enqueue(ctx, JobPush, payload, queue.WithID(id))
		}
	}
	if err != nil {
		s.log.ErrorContext(ctx, "enqueueing push failed", "type", job.Type, "recipient", job.RecipientID, "err", err)
	}
}

func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}
