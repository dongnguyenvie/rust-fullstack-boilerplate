package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/ids"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/safety/model"
)

// raise creates the flag unless one of that type is open; an open one is raised to URGENT when
// asked (SAF-38). It reports whether a new flag was made.
func (s *Service) raise(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) (bool, error) {
	open, err := s.Store.OpenFlag(ctx, userID, typ)
	if err != nil {
		return false, err
	}
	now := s.now()
	if open != nil {
		if p == enum.ModerationPriorityUrgent && open.Priority != p {
			return false, s.Store.SetFlagPriority(ctx, open.ID, p, now)
		}
		return false, nil
	}
	f := &model.UserFlag{ID: ids.New(), UserID: userID, Type: typ, Priority: p, CreatedAt: now, UpdatedAt: now}
	if details != nil {
		if f.Details, err = json.Marshal(details); err != nil {
			return false, err
		}
	}
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		if err := s.Store.CreateFlag(ctx, f); err != nil {
			return err
		}
		return s.Events.Publish(ctx, model.TopicFlagged, model.Flagged{FlagID: f.ID, UserID: userID, Type: typ})
	})
	if err != nil {
		return false, err
	}
	return true, nil
}

func (s *Service) raiseQuietly(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) {
	if _, err := s.raise(ctx, userID, typ, p, details); err != nil {
		s.Log.ErrorContext(ctx, "safety: raising a flag failed", "userId", userID, "type", typ, "err", err)
	}
}

// RaiseFlag is the port for other modules.
func (s *Service) RaiseFlag(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) error {
	_, err := s.raise(ctx, userID, typ, p, details)
	return err
}

// ResolveFlag closes the open flag of that type (SAF-22, SAF-28); false when none was open.
func (s *Service) ResolveFlag(ctx context.Context, userID string, typ enum.UserFlagType, resolution string) (bool, error) {
	return s.Store.ResolveFlag(ctx, userID, typ, resolution, s.now())
}

// CapReached raises RATE_LIMITED when a hard cap trips (SAF-38).
func (s *Service) CapReached(ctx context.Context, userID, capName string) {
	s.raiseQuietly(ctx, userID, enum.UserFlagTypeRateLimited, enum.ModerationPriorityNormal, map[string]any{"cap": capName})
}

// SpamSuspected is CHA-32: chats reports a spamming member.
func (s *Service) SpamSuspected(ctx context.Context, userID, conversationID string) {
	s.raiseQuietly(ctx, userID, enum.UserFlagTypeRateLimited, enum.ModerationPriorityNormal,
		map[string]any{"cap": "messages.spam", "conversationId": conversationID})
}

// SentAnyway is CHA-65 / CHA-66: count the "Send anyway" (ids only) and flag at 5 within 7 days.
func (s *Service) SentAnyway(ctx context.Context, userID, conversationID, messageID string) {
	now := s.now()
	err := s.Store.CreateConfirmation(ctx, &model.OffensiveSendConfirmation{
		ID: ids.New(), UserID: userID, ConversationID: conversationID, MessageID: messageID, CreatedAt: now,
	})
	if err == nil {
		var n int
		if n, err = s.Store.CountConfirmations(ctx, userID, now.Add(-model.Rules.SentAnywayWindow)); err == nil && n >= model.Rules.SentAnywayFlagCount {
			err = s.RaiseFlag(ctx, userID, enum.UserFlagTypeOffensiveMessages, enum.ModerationPriorityNormal,
				map[string]any{"count": n, "windowDays": int(model.Rules.SentAnywayWindow / model.Day)})
		}
	}
	if err != nil {
		s.Log.ErrorContext(ctx, "safety: send-anyway handling failed", "userId", userID, "err", err)
	}
}

// PurgeSentAnyway deletes confirmations older than 90 days (CHA-65).
func (s *Service) PurgeSentAnyway(ctx context.Context) error {
	return s.Store.DeleteConfirmationsBefore(ctx, s.now().Add(-model.Rules.SentAnywayKeep))
}

// CheckLikeRatio is SAF-26: over the most recent 500 swipes, at least 200 and a like ratio above
// 95 %. Skipped while a flag is open or for 30 days after a moderator's clear (SAF-28).
func (s *Service) CheckLikeRatio(ctx context.Context, userID string) (bool, error) {
	st, err := s.Swipes.LikeStats(ctx, userID, model.Rules.LikeRatioWindowSwipes)
	if err != nil {
		return false, err
	}
	if st.Total < model.Rules.LikeRatioMinSwipes || float64(st.Likes)/float64(st.Total) <= model.Rules.LikeRatioThreshold {
		return false, nil
	}
	skip, err := s.Store.RecentClearedFlag(ctx, userID, enum.UserFlagTypeLikeEveryone, s.now().Add(-model.Rules.LikeRatioClearWindow))
	if err != nil || skip {
		return false, err
	}
	return s.raise(ctx, userID, enum.UserFlagTypeLikeEveryone, enum.ModerationPriorityNormal,
		map[string]any{"total": st.Total, "likes": st.Likes, "ratio": float64(st.Likes) / float64(st.Total)})
}

// NightlyLikeRatio checks everyone who swiped in the last 24 h (SAF-26, SAF-38).
func (s *Service) NightlyLikeRatio(ctx context.Context) error {
	users, err := s.Swipes.SwipersSince(ctx, s.now().Add(-model.Day))
	if err != nil {
		return err
	}
	flagged := 0
	for _, u := range users {
		if ok, err := s.CheckLikeRatio(ctx, u); err != nil {
			s.Log.WarnContext(ctx, "safety: like-ratio check failed", "userId", u, "err", err)
		} else if ok {
			flagged++
		}
	}
	if flagged > 0 {
		s.Log.InfoContext(ctx, "safety: members flagged for liking everyone", "count", flagged)
	}
	return nil
}

// SwipeCheck is SAF-24 / SAF-27 / SAF-39, run before every new swipe: fixed windows per minute and
// per day, or 20 per hour while a LIKE_EVERYONE flag is open. ok false carries the reset time;
// a tripped daily cap raises RATE_LIMITED (SAF-38).
func (s *Service) SwipeCheck(ctx context.Context, userID string) (ok bool, resetsAt time.Time, err error) {
	lim := model.RateLimits.Swipes
	throttled, err := s.Store.HasOpenFlag(ctx, userID, enum.UserFlagTypeLikeEveryone)
	if err != nil {
		return false, time.Time{}, err
	}
	type window struct {
		name string
		rule ratelimit.Rule
	}
	windows := []window{{"swipes.perMinute", ratelimit.Rule{Limit: lim.PerMinute, Window: time.Minute}}, {"swipes.perDay", ratelimit.Rule{Limit: lim.PerDay, Window: model.Day}}}
	if throttled {
		windows = append(windows, window{"swipes.throttled", ratelimit.Rule{Limit: lim.ThrottledPerHour, Window: time.Hour}})
	}
	for _, w := range windows {
		res, err := s.Limiter.Allow(ctx, "safety:rl:"+w.name+":"+userID, w.rule)
		if err != nil {
			return false, time.Time{}, err
		}
		if !res.Allowed {
			if w.name == "swipes.perDay" {
				s.CapReached(ctx, userID, w.name)
			}
			return false, s.now().Add(res.RetryAfter), nil
		}
	}
	return true, time.Time{}, nil
}
