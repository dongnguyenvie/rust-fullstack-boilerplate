package biz

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
	"api/module/notifications/port"
)

// The listeners below turn the events of other modules (topics in their ports, payloads in
// events_in.go) into the queued push or the token cleanup they ask for (NTF-1, NTF-9). Each
// returns an error to retry; the push job ids keep a retry from pushing twice.

// OnSignedOut drops the tokens of the device that signed out (NTF-9).
func (s *Service) OnSignedOut(ctx context.Context, e model.SignedOutEvent) error {
	return s.store.DeleteTokens(ctx, e.UserID, e.DeviceID)
}

// OnUserGone drops the member's tokens (sign out everywhere, deletion).
func (s *Service) OnUserGone(ctx context.Context, e model.UserEvent) error {
	return s.store.DeleteTokens(ctx, e.UserID, "")
}

// OnUserPurged also drops the member's settings and marketing data (MKT-6).
func (s *Service) OnUserPurged(ctx context.Context, e model.UserEvent) error {
	return errors.Join(
		s.store.DeleteTokens(ctx, e.UserID, ""),
		s.store.DeletePreferences(ctx, e.UserID),
		s.store.DeleteUserMarketing(ctx, e.UserID),
	)
}

// OnMatchCreated sends new_match: both members get new_match (the job id keeps it to once each, P5.4).
func (s *Service) OnMatchCreated(ctx context.Context, e model.MatchCreatedEvent) error {
	var errs []error
	for _, p := range [][2]string{{e.UserLowID, e.UserHighID}, {e.UserHighID, e.UserLowID}} {
		errs = append(errs, s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeNewMatch, RecipientID: p[0], ActorID: p[1], MatchID: e.MatchID},
			fmt.Sprintf("match-%s-%s", e.MatchID, p[0]), 0))
	}
	if e.ExpiresAt != nil {
		errs = append(errs, s.scheduleExpiryReminders(ctx, e.MatchID, e.UserLowID, e.UserHighID, *e.ExpiresAt))
	}
	return errors.Join(errs...)
}

// OnMatchExtended is MAT-65: a new reminder for the new expiry; the one queued for the old time skips itself.
func (s *Service) OnMatchExtended(ctx context.Context, e model.MatchExtendedEvent) error {
	return s.scheduleExpiryReminders(ctx, e.MatchID, e.UserLowID, e.UserHighID, e.ExpiresAt)
}

// scheduleExpiryReminders: match_expiring to both members 3 h before the expiry, once per expiry time.
func (s *Service) scheduleExpiryReminders(ctx context.Context, matchID, low, high string, expiresAt time.Time) error {
	delay := expiresAt.Add(-model.MatchExpiryReminderLead).Sub(s.clock.Now())
	if delay <= 0 {
		return nil
	}
	at := expiresAt.UnixMilli()
	var errs []error
	for _, p := range [][2]string{{low, high}, {high, low}} {
		errs = append(errs, s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeMatchExpiring, RecipientID: p[0], ActorID: p[1], MatchID: matchID, ExpiresAtMs: at},
			fmt.Sprintf("match-expiring-%s-%s-%d", matchID, p[0], at), delay))
	}
	return errors.Join(errs...)
}

// OnMessageSent is new_message to the recipient.
func (s *Service) OnMessageSent(ctx context.Context, e model.MessageSentEvent) error {
	text := ""
	if e.Text != nil {
		text = truncate(*e.Text, model.PreviewMax)
	}
	return s.enqueue(ctx, port.PushJob{
		Type: enum.NotificationTypeNewMessage, RecipientID: e.RecipientID, ActorID: e.SenderID,
		MatchID: e.MatchID, ConversationID: e.ConversationID, Text: text,
	}, "message-"+e.MessageID, 0)
}

// OnCall is CHA-116 (the job checks the call still rings when it runs) and CHA-117.
func (s *Service) OnCall(t enum.NotificationType, prefix string) func(context.Context, model.CallEvent) error {
	return func(ctx context.Context, e model.CallEvent) error {
		return s.enqueue(ctx, port.PushJob{Type: t, RecipientID: e.CalleeID, ActorID: e.CallerID, ConversationID: e.ConversationID, CallID: e.CallID},
			prefix+"-"+e.CallID, 0)
	}
}

// OnSuperLiked is NTF-4. A super like that completed a match is covered by new_match; one push per
// sender-receiver pair for good, and at most ten per receiver per day.
func (s *Service) OnSuperLiked(ctx context.Context, e model.SwipeEvent) error {
	if e.MatchID != nil {
		return nil
	}
	// Fail open: when the cache is down the push is sent and the worker still checks the rest.
	if n, err := s.cache.Incr(ctx, fmt.Sprintf("ntf:sl:pair:%s:%s", e.SwiperID, e.TargetID), model.SuperLikePairTTL); err == nil && n > 1 {
		return nil
	}
	day := s.clock.Now().Format("2006-01-02")
	if n, err := s.cache.Incr(ctx, fmt.Sprintf("ntf:sl:day:%s:%s", e.TargetID, day), 24*time.Hour); err == nil && n > model.SuperLikePerDay {
		return nil
	}
	return s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeSuperLike, RecipientID: e.TargetID, ActorID: e.SwiperID}, "super-like-"+e.SwipeID, 0)
}

// OnVerificationDecided is NTF-27: the actor is the member themself.
func (s *Service) OnVerificationDecided(ctx context.Context, e model.VerificationDecidedEvent) error {
	return s.enqueue(ctx, port.PushJob{Type: enum.NotificationTypeVerificationDecided, RecipientID: e.UserID, ActorID: e.UserID, VerificationRequestID: e.RequestID},
		"verification-"+e.RequestID, 0)
}

// enqueue adds the push job under id (a retried event adds no second waiting job).
func (s *Service) enqueue(ctx context.Context, job port.PushJob, id string, delay time.Duration) error {
	payload, err := json.Marshal(job)
	if err != nil {
		return err
	}
	if delay > 0 {
		_, err = s.jobs.EnqueueIn(ctx, delay, JobPush, payload, queue.WithID(id))
	} else {
		_, err = s.jobs.Enqueue(ctx, JobPush, payload, queue.WithID(id))
	}
	if err != nil {
		return fmt.Errorf("enqueueing push %s for %s: %w", job.Type, job.RecipientID, err)
	}
	return nil
}

func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}
