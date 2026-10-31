package biz

import (
	"context"
	"encoding/json"

	"api/module/profiles/model"
)

// OnOnboarded is PRO-50..51: the default settings are stored once the birthday is known, so
// discovery can join on a real row.
func (s *Service) OnOnboarded(ctx context.Context, userID string) error {
	m, err := s.Members.Member(ctx, userID)
	if err != nil || m == nil {
		return err
	}
	return s.Store.EnsureDiscovery(ctx, defaultSettings(userID, m.Birthday, s.Clock.Now()))
}

// OnPurged is ACC-61: the purge removes the member's profile, prompts, settings and Spotify.
func (s *Service) OnPurged(ctx context.Context, userID string) error {
	return s.Store.PurgeMember(ctx, userID)
}

// Listen runs the listeners of the users lifecycle events until ctx is done or the pub/sub
// closes (ENG-474). A failing listener is logged; the event is not retried (at-most-once).
func (s *Service) Listen(ctx context.Context) error {
	handlers := map[string]func(context.Context, string) error{
		model.TopicUserOnboarded: s.OnOnboarded,
		model.TopicUserPurged:    s.OnPurged,
	}
	for topic, handle := range handlers {
		sub, err := s.PubSub.Subscribe(ctx, topic)
		if err != nil {
			return err
		}
		go func() {
			defer sub.Close()
			for msg := range sub.C() {
				var ev model.UserLifecycle
				if err := json.Unmarshal(msg.Payload, &ev); err != nil || ev.UserID == "" {
					s.Log.ErrorContext(ctx, "profiles: bad event", "topic", topic, "err", err)
					continue
				}
				if err := handle(ctx, ev.UserID); err != nil {
					s.Log.ErrorContext(ctx, "profiles: listener failed", "topic", topic, "userId", ev.UserID, "err", err)
				}
			}
		}()
	}
	return nil
}
