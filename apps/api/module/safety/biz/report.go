package biz

import (
	"context"
	"slices"
	"strings"
	"time"

	"api/common/apperror"
	"api/common/ids"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/safety/model"
)

// ReportInput is a filing (SAF-9).
type ReportInput struct {
	UserID         string
	Reason         enum.ReportReason
	Details        string
	Context        enum.ReportContext
	ConversationID string
}

// ReportUser is SAF-9..17: the report, its evidence and the block in one transaction; the match
// ends after commit (SAF-33).
func (s *Service) ReportUser(ctx context.Context, reporterID string, in ReportInput) error {
	details := strings.TrimSpace(in.Details)
	if in.Reason == enum.ReportReasonOther && details == "" {
		return model.ErrDetailsRequired
	}
	if !ids.Valid(in.UserID) {
		return model.ErrNotFound
	}
	if err := s.assertTarget(ctx, reporterID, in.UserID); err != nil {
		return err
	}
	res, err := s.Limiter.Allow(ctx, "safety:rl:report:"+reporterID, ratelimit.Rule{Limit: model.RateLimits.ReportsPerDay, Window: model.Day})
	if err != nil {
		return err
	}
	if !res.Allowed {
		s.raiseQuietly(ctx, reporterID, enum.UserFlagTypeRateLimited, enum.ModerationPriorityNormal, map[string]any{"cap": "reports.perDay"})
		return apperror.RateLimited()
	}

	convID, err := s.conversationFor(ctx, reporterID, in.UserID, in.Context, in.ConversationID)
	if err != nil {
		return err
	}
	ev, err := s.snapshot(ctx, in.UserID, convID)
	if err != nil {
		return err
	}
	lowTrust, err := s.isLowTrust(ctx, reporterID)
	if err != nil {
		return err
	}

	now := s.now()
	var report *model.Report
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		blockCreated, err := s.Store.CreateBlock(ctx, &model.Block{ID: ids.New(), BlockerID: reporterID, BlockedID: in.UserID, CreatedAt: now})
		if err != nil {
			return err
		}
		open, err := s.Store.OpenReport(ctx, reporterID, in.UserID, now.Add(-model.Rules.ReportMergeWindow))
		if err != nil {
			return err
		}
		if open != nil {
			reasons := open.Reasons
			if !slices.Contains(reasons, string(in.Reason)) {
				reasons = append(slices.Clone(reasons), string(in.Reason))
			}
			open.Reasons = reasons
			if details != "" {
				open.Details = &details
			}
			if open.ConversationID == nil {
				open.ConversationID = convID
			}
			open.Priority = priorityOf(reasons, open.Priority)
			open.UpdatedAt = now
			if err := s.Store.UpdateReport(ctx, open); err != nil {
				return err
			}
			report = open
		} else {
			report = &model.Report{
				ID: ids.New(), ReporterID: reporterID, ReportedID: in.UserID, Reasons: []string{string(in.Reason)},
				Context: in.Context, ConversationID: convID, Status: enum.ReportStatusOpen,
				Priority: priorityOf([]string{string(in.Reason)}, ""), IsLowTrust: lowTrust, CreatedAt: now, UpdatedAt: now,
			}
			if details != "" {
				report.Details = &details
			}
			if err := s.Store.CreateReport(ctx, report); err != nil {
				return err
			}
		}
		snap, err := ev.row(report.ID, now)
		if err != nil {
			return err
		}
		if err := s.Store.CreateSnapshot(ctx, snap); err != nil {
			return err
		}
		if err := s.publishBlocked(ctx, reporterID, in.UserID, blockCreated); err != nil {
			return err
		}
		reasons := make([]enum.ReportReason, len(report.Reasons))
		for i, r := range report.Reasons {
			reasons[i] = enum.ReportReason(r)
		}
		return s.Events.Publish(ctx, model.TopicReported, model.Reported{
			ReportID: report.ID, ReporterID: reporterID, ReportedID: in.UserID, Reasons: reasons,
			Context: report.Context, Priority: report.Priority,
		})
	})
	if err != nil {
		return err
	}

	if err := s.afterBlock(ctx, reporterID, in.UserID); err != nil {
		// The report and the block are committed and visible to every check; ending the match is retried by a later block.
		s.Log.ErrorContext(ctx, "safety: ending the match after a report failed", "reportId", report.ID, "err", err)
	}
	if err := s.evaluateAutoHide(ctx, report, in.Reason); err != nil {
		s.Log.ErrorContext(ctx, "safety: auto-hide check failed", "reportId", report.ID, "err", err)
	}
	return nil
}

func priorityOf(reasons []string, current enum.ModerationPriority) enum.ModerationPriority {
	if current == enum.ModerationPriorityUrgent {
		return current
	}
	for _, u := range model.UrgentReasons {
		if slices.Contains(reasons, string(u)) {
			return enum.ModerationPriorityUrgent
		}
	}
	return enum.ModerationPriorityNormal
}

// conversationFor is the conversation whose messages become evidence: a given id must be shared
// by the pair; without one, chat-like contexts use the pair's conversation if any.
func (s *Service) conversationFor(ctx context.Context, reporterID, reportedID string, c enum.ReportContext, given string) (*string, error) {
	if given != "" {
		if !ids.Valid(given) {
			return nil, model.ErrNotFound
		}
		ok, err := s.Conversations.Shared(ctx, given, reporterID, reportedID)
		if err != nil {
			return nil, err
		}
		if !ok {
			return nil, model.ErrNotFound
		}
		return &given, nil
	}
	if c == enum.ReportContextProfile {
		return nil, nil
	}
	id, err := s.Conversations.OfPair(ctx, reporterID, reportedID)
	if err != nil || id == "" {
		return nil, err
	}
	return &id, nil
}

// isLowTrust is SAF-17: banned, or 5+ reports dismissed as not_a_violation in 30 days.
func (s *Service) isLowTrust(ctx context.Context, reporterID string) (bool, error) {
	status, ok, err := s.Members.Status(ctx, reporterID)
	if err != nil {
		return false, err
	}
	if ok && status == enum.MemberStatusBanned {
		return true, nil
	}
	n, err := s.Store.DismissedAsNotAViolation(ctx, reporterID, s.now().Add(-model.Rules.LowTrustWindow))
	return n >= model.Rules.LowTrustDismissed, err
}

// evaluateAutoHide is SAF-16 (underage hides at once) and SAF-18 (3 distinct trusted reporters
// in 30 days). Low-trust reports trigger neither (SAF-36).
func (s *Service) evaluateAutoHide(ctx context.Context, r *model.Report, reason enum.ReportReason) error {
	if r.IsLowTrust {
		return nil
	}
	if reason == enum.ReportReasonUnderage {
		return s.autoHide(ctx, r.ReportedID, model.AutoHideUnderage)
	}
	n, err := s.Store.TrustedOpenReporters(ctx, r.ReportedID, s.now().Add(-model.Rules.AutoHideWindow))
	if err != nil {
		return err
	}
	if n >= model.Rules.AutoHideReporters {
		return s.autoHide(ctx, r.ReportedID, model.AutoHideReports)
	}
	return nil
}

// autoHide is SAF-20 / SAF-23 / SAF-37: ACTIVE -> HIDDEN (a paused member stays paused; the open
// flag keeps them out of decks), an urgent AUTO_HIDDEN flag and every open report raised.
func (s *Service) autoHide(ctx context.Context, userID, reason string) error {
	return s.Store.InTx(ctx, func(ctx context.Context) error {
		already, err := s.Store.HasOpenFlag(ctx, userID, enum.UserFlagTypeAutoHidden)
		if err != nil {
			return err
		}
		if _, err := s.Members.TransitionStatus(ctx, userID, enum.MemberStatusActive, enum.MemberStatusHidden); err != nil {
			return err
		}
		if err := s.Store.RaiseOpenReportsToUrgent(ctx, userID, s.now()); err != nil {
			return err
		}
		if already {
			return nil
		}
		if _, err := s.raise(ctx, userID, enum.UserFlagTypeAutoHidden, enum.ModerationPriorityUrgent, map[string]any{"reason": reason}); err != nil {
			return err
		}
		return s.Events.Publish(ctx, model.TopicAutoHidden, model.AutoHidden{UserID: userID, Reason: reason})
	})
}

// ReportableContact is a row of reportableContacts (SAF-13).
type ReportableContact struct {
	UserID    string    `json:"userId"`
	MatchID   string    `json:"matchId"`
	FirstName string    `json:"firstName"`
	Photo     *string   `json:"photo"`
	MatchedAt time.Time `json:"matchedAt"`
	EndedAt   time.Time `json:"endedAt"`
}

// ReportableContacts lists the people the member matched with in the last 180 days, newest end
// first; members no longer visible and blocked pairs drop out.
func (s *Service) ReportableContacts(ctx context.Context, viewerID string) ([]ReportableContact, error) {
	ended, err := s.Matches.EndedSince(ctx, viewerID, s.now().Add(-model.Rules.PastContactWindow), model.Rules.PastContactsMax)
	if err != nil {
		return nil, err
	}
	out := []ReportableContact{}
	if len(ended) == 0 {
		return out, nil
	}
	others := make([]string, len(ended))
	for i, m := range ended {
		others[i] = m.OtherID
	}
	blocked, err := s.BlockedAmong(ctx, viewerID, others)
	if err != nil {
		return nil, err
	}
	cards, err := s.Members.Cards(ctx, viewerID, others)
	if err != nil {
		return nil, err
	}
	for _, m := range ended {
		card, ok := cards[m.OtherID]
		if !ok || blocked[m.OtherID] {
			continue
		}
		out = append(out, ReportableContact{
			UserID: card.UserID, MatchID: m.MatchID, FirstName: card.FirstName, Photo: card.Photo,
			MatchedAt: m.MatchedAt, EndedAt: m.EndedAt,
		})
	}
	return out, nil
}
