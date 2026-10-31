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

// ReportUserStore is what filing a report needs from storage.
type ReportUserStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// CreateBlock inserts the pair; false when it already existed.
	CreateBlock(ctx context.Context, b *model.Block) (bool, error)
	OpenReport(ctx context.Context, reporterID, reportedID string, since time.Time) (*model.Report, error)
	CreateReport(ctx context.Context, r *model.Report) error
	UpdateReport(ctx context.Context, r *model.Report) error
	CreateSnapshot(ctx context.Context, s *model.ReportSnapshot) error
	// DismissedAsNotAViolation counts the reporter's reports dismissed as NOT_A_VIOLATION since.
	DismissedAsNotAViolation(ctx context.Context, reporterID string, since time.Time) (int, error)
}

// ReportUser is SAF-9..17: the report, its evidence and the block in one transaction; the match
// ends after commit (SAF-33).
type ReportUser struct {
	store    ReportUserStore
	raise    *RaiseFlag
	autoHide *AutoHide
	d        Deps
}

// NewReportUser returns the use case.
func NewReportUser(store ReportUserStore, raise *RaiseFlag, autoHide *AutoHide, d Deps) *ReportUser {
	return &ReportUser{store: store, raise: raise, autoHide: autoHide, d: d}
}

// Run files the report of reporterID.
func (u *ReportUser) Run(ctx context.Context, reporterID string, in ReportInput) error {
	details := strings.TrimSpace(in.Details)
	if in.Reason == enum.ReportReasonOther && details == "" {
		return model.ErrDetailsRequired
	}
	if !ids.Valid(in.UserID) {
		return model.ErrNotFound
	}
	if err := assertTarget(ctx, u.d, reporterID, in.UserID); err != nil {
		return err
	}
	res, err := u.d.Limiter.Allow(ctx, "safety:rl:report:"+reporterID, ratelimit.Rule{Limit: model.RateLimits.ReportsPerDay, Window: model.Day})
	if err != nil {
		return err
	}
	if !res.Allowed {
		u.raise.Quietly(ctx, reporterID, enum.UserFlagTypeRateLimited, enum.ModerationPriorityNormal, map[string]any{"cap": "reports.perDay"})
		return apperror.RateLimited()
	}

	convID, err := u.conversationFor(ctx, reporterID, in.UserID, in.Context, in.ConversationID)
	if err != nil {
		return err
	}
	ev, err := takeEvidence(ctx, u.d, in.UserID, convID)
	if err != nil {
		return err
	}
	lowTrust, err := u.isLowTrust(ctx, reporterID)
	if err != nil {
		return err
	}

	now := u.d.Clock.Now()
	var report *model.Report
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		blockCreated, err := u.store.CreateBlock(ctx, &model.Block{ID: ids.New(), BlockerID: reporterID, BlockedID: in.UserID, CreatedAt: now})
		if err != nil {
			return err
		}
		if report, err = u.fileOrMerge(ctx, reporterID, in, details, convID, lowTrust, now); err != nil {
			return err
		}
		snap, err := ev.row(report.ID, now)
		if err != nil {
			return err
		}
		if err := u.store.CreateSnapshot(ctx, snap); err != nil {
			return err
		}
		if err := publishBlocked(ctx, u.d, reporterID, in.UserID, blockCreated); err != nil {
			return err
		}
		reasons := make([]enum.ReportReason, len(report.Reasons))
		for i, r := range report.Reasons {
			reasons[i] = enum.ReportReason(r)
		}
		return u.d.Events.Publish(ctx, model.TopicReported, model.Reported{
			ReportID: report.ID, ReporterID: reporterID, ReportedID: in.UserID, Reasons: reasons,
			Context: report.Context, Priority: report.Priority,
		})
	})
	if err != nil {
		return err
	}

	if err := endMatchAfterBlock(ctx, u.d, reporterID, in.UserID); err != nil {
		// The report and the block are committed and visible to every check; ending the match is retried by a later block.
		u.d.Log.ErrorContext(ctx, "safety: ending the match after a report failed", "reportId", report.ID, "err", err)
	}
	if err := u.autoHide.Run(ctx, report, in.Reason); err != nil {
		u.d.Log.ErrorContext(ctx, "safety: auto-hide check failed", "reportId", report.ID, "err", err)
	}
	return nil
}

// fileOrMerge merges the filing into the reporter's open report of the pair (SAF-11) or creates one.
func (u *ReportUser) fileOrMerge(ctx context.Context, reporterID string, in ReportInput, details string, convID *string, lowTrust bool, now time.Time) (*model.Report, error) {
	open, err := u.store.OpenReport(ctx, reporterID, in.UserID, now.Add(-model.Rules.ReportMergeWindow))
	if err != nil {
		return nil, err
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
		return open, u.store.UpdateReport(ctx, open)
	}
	report := &model.Report{
		ID: ids.New(), ReporterID: reporterID, ReportedID: in.UserID, Reasons: []string{string(in.Reason)},
		Context: in.Context, ConversationID: convID, Status: enum.ReportStatusOpen,
		Priority: priorityOf([]string{string(in.Reason)}, ""), IsLowTrust: lowTrust, CreatedAt: now, UpdatedAt: now,
	}
	if details != "" {
		report.Details = &details
	}
	return report, u.store.CreateReport(ctx, report)
}

func priorityOf(reasons []string, current enum.ModerationPriority) enum.ModerationPriority {
	if current == enum.ModerationPriorityUrgent {
		return current
	}
	for _, urgent := range model.UrgentReasons {
		if slices.Contains(reasons, string(urgent)) {
			return enum.ModerationPriorityUrgent
		}
	}
	return enum.ModerationPriorityNormal
}

// conversationFor is the conversation whose messages become evidence: a given id must be shared
// by the pair; without one, chat-like contexts use the pair's conversation if any.
func (u *ReportUser) conversationFor(ctx context.Context, reporterID, reportedID string, c enum.ReportContext, given string) (*string, error) {
	if given != "" {
		if !ids.Valid(given) {
			return nil, model.ErrNotFound
		}
		ok, err := u.d.Conversations.Shared(ctx, given, reporterID, reportedID)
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
	id, err := u.d.Conversations.OfPair(ctx, reporterID, reportedID)
	if err != nil || id == "" {
		return nil, err
	}
	return &id, nil
}

// isLowTrust is SAF-17: banned, or 5+ reports dismissed as not_a_violation in 30 days.
func (u *ReportUser) isLowTrust(ctx context.Context, reporterID string) (bool, error) {
	status, ok, err := u.d.Members.Status(ctx, reporterID)
	if err != nil {
		return false, err
	}
	if ok && status == enum.MemberStatusBanned {
		return true, nil
	}
	n, err := u.store.DismissedAsNotAViolation(ctx, reporterID, u.d.Clock.Now().Add(-model.Rules.LowTrustWindow))
	return n >= model.Rules.LowTrustDismissed, err
}
