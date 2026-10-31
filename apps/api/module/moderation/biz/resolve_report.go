package biz

import (
	"context"
	"strings"

	"api/internal/enum"
	"api/module/moderation/model"
	safetyport "api/module/safety/port"
)

// ResolveReportInput closes a report (MOD-15, MOD-31).
type ResolveReportInput struct {
	ReportID      string
	Decision      enum.ReportDecision
	DismissReason enum.DismissReason
	Note          string
	// Action is the sanction of an ACTION decision; UserID and ReportID are filled in.
	Action *ActInput
}

// ResolveReportStore is what resolving a report needs from storage.
type ResolveReportStore interface {
	ActStore
	ClaimsStore
}

// ResolveReport dismisses one report, or applies a sanction and closes every open report on the
// target in the same transaction. Refused while another moderator holds the report (MOD-12).
type ResolveReport struct {
	store  ResolveReportStore
	act    *Act
	claims *Claims
	items  reportItems
	audit  *Recorder
	d      Deps
}

// NewResolveReport returns the use case.
func NewResolveReport(store ResolveReportStore, d Deps) *ResolveReport {
	return &ResolveReport{store: store, act: NewAct(store, d), claims: NewClaims(store, d), items: newReportItems(store, d), audit: NewRecorder(d), d: d}
}

// Run resolves the report and returns it as the queue shows it.
func (u *ResolveReport) Run(ctx context.Context, actorID string, in ResolveReportInput) (ReportItem, error) {
	r, err := u.d.Reports.Report(ctx, in.ReportID)
	if err != nil {
		return ReportItem{}, err
	}
	if r == nil {
		return ReportItem{}, model.ErrNotFound
	}
	if !isOpenReport(r.Status) {
		return ReportItem{}, model.ErrAlreadyResolved
	}
	note := strings.TrimSpace(in.Note)
	if len(note) < model.NoteMin {
		return ReportItem{}, model.ErrNoteRequired
	}
	if err := u.claims.AssertFree(ctx, actorID, enum.QueueItemTypeReport, []string{r.ID}); err != nil {
		return ReportItem{}, err
	}
	if in.Decision == enum.ReportDecisionDismiss {
		err = u.dismiss(ctx, actorID, *r, in.DismissReason, note)
	} else {
		err = u.sanction(ctx, actorID, *r, in.Action, note)
	}
	if err != nil {
		return ReportItem{}, err
	}
	updated, err := u.d.Reports.Report(ctx, r.ID)
	if err != nil || updated == nil {
		return ReportItem{}, err
	}
	return u.items.one(ctx, *updated)
}

// dismiss closes the one report; the target's auto-hide lifts when no open report is left.
func (u *ResolveReport) dismiss(ctx context.Context, actorID string, r safetyport.ModerationReport, reason enum.DismissReason, note string) error {
	resolution := string(enum.DismissReasonNoAction)
	if reason != "" {
		resolution = string(reason)
	}
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		closed, err := u.d.Reports.CloseReport(ctx, r.ID, enum.ReportStatusDismissed, resolution, actorID, u.d.Clock.Now())
		if err != nil {
			return err
		}
		if !closed {
			return model.ErrAlreadyResolved
		}
		return u.claims.DropClaims(ctx, enum.QueueItemTypeReport, []string{r.ID})
	})
	if err != nil {
		return err
	}
	_ = u.audit.Record(ctx, model.AuditEntry{Actor: actorID, Action: model.AuditReportResolve, Entity: model.AuditEntityReport, EntityID: r.ID, Target: r.ReportedID,
		Before: map[string]any{"status": r.Status},
		After:  map[string]any{"status": enum.ReportStatusDismissed, "resolution": resolution, "note": note, "reportedId": r.ReportedID}})
	if open, err := u.d.Reports.CountOpenReports(ctx, r.ReportedID); err == nil && open == 0 {
		liftAutoHide(ctx, u.d, r.ReportedID, "DISMISS")
	}
	return nil
}

// sanction takes the action and closes every open report on the target with it (MOD-17).
func (u *ResolveReport) sanction(ctx context.Context, actorID string, r safetyport.ModerationReport, in *ActInput, note string) error {
	if in == nil {
		return model.ErrActionRequired
	}
	act := *in
	act.UserID, act.Note, act.ReportID = r.ReportedID, note, r.ID
	now := u.d.Clock.Now()
	var closedIDs []string
	taken, err := u.act.Run(ctx, actorID, act, func(ctx context.Context, a model.Action) error {
		open, err := u.d.Reports.OpenReportsOfTarget(ctx, r.ReportedID)
		if err != nil {
			return err
		}
		found := false
		for _, o := range open {
			closedIDs = append(closedIDs, o.ID)
			found = found || o.ID == r.ID
		}
		if !found {
			return model.ErrAlreadyResolved
		}
		if err := u.d.Reports.CloseReports(ctx, closedIDs, enum.ReportStatusActioned, string(a.Type), actorID, now); err != nil {
			return err
		}
		return u.claims.DropClaims(ctx, enum.QueueItemTypeReport, closedIDs)
	})
	if err != nil {
		return err
	}
	_ = u.audit.Record(ctx, model.AuditEntry{Actor: actorID, Action: model.AuditReportResolve, Entity: model.AuditEntityReport, EntityID: r.ID, Target: r.ReportedID,
		Before: map[string]any{"status": r.Status},
		After:  map[string]any{"status": enum.ReportStatusActioned, "resolution": taken.Type, "actionId": taken.ID, "note": note, "reportedId": r.ReportedID, "closedReportIds": closedIDs}})
	return nil
}
