package biz

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/model"
)

// ReportItem is a report in the queue (MOD-13..15).
type ReportItem struct {
	ID               string                  `json:"id"`
	ReporterID       string                  `json:"reporterId"`
	ReportedID       string                  `json:"reportedId"`
	Reasons          []string                `json:"reasons"`
	Details          *string                 `json:"details"`
	Context          enum.ReportContext      `json:"context" enum:"PROFILE,CHAT,MATCH,PAST_CONTACT"`
	ConversationID   *string                 `json:"conversationId"`
	Status           enum.ReportStatus       `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Priority         enum.ModerationPriority `json:"priority" enum:"NORMAL,URGENT"`
	LowTrust         bool                    `json:"lowTrust"`
	Resolution       *string                 `json:"resolution"`
	ResolvedBy       *string                 `json:"resolvedBy"`
	ResolvedAt       *time.Time              `json:"resolvedAt"`
	CreatedAt        time.Time               `json:"createdAt"`
	TargetAutoHidden bool                    `json:"targetAutoHidden"`
	TargetOpenReport int                     `json:"targetOpenReports"`
	TargetStatus     string                  `json:"targetStatus"`
	TargetFirstName  *string                 `json:"targetFirstName"`
	Claim            *Claim                  `json:"claim"`
}

// EvidencePhoto is a signed image of an evidence snapshot.
type EvidencePhoto struct {
	PhotoID *string `json:"photoId"`
	URL     string  `json:"url"`
}

// Evidence is one snapshot of a report; the chat part needs evidence:read (MOD-34).
type Evidence struct {
	ID              string          `json:"id"`
	ProfileSnapshot json.RawMessage `json:"profileSnapshot" type:"object" nullable:"true"`
	ChatSnapshot    json.RawMessage `json:"chatSnapshot" type:"object" nullable:"true"`
	Photos          []EvidencePhoto `json:"photos"`
	ChatPhotos      []EvidencePhoto `json:"chatPhotos"`
	ChatVoices      []EvidencePhoto `json:"chatVoices"`
	CreatedAt       time.Time       `json:"createdAt"`
}

// ReportDetail is a report with its evidence, the target's other reports and sanctions (MOD-14).
type ReportDetail struct {
	ReportItem
	ReporterFirstName *string      `json:"reporterFirstName"`
	Evidence          []Evidence   `json:"evidence"`
	TargetReports     []ReportItem `json:"targetReports"`
	TargetActions     []Action     `json:"targetActions"`
}

func (s *Service) reportItems(ctx context.Context, rows []model.Report) ([]ReportItem, error) {
	if len(rows) == 0 {
		return []ReportItem{}, nil
	}
	targetIDs := make([]string, len(rows))
	reportIDs := make([]string, len(rows))
	for i, r := range rows {
		targetIDs[i], reportIDs[i] = r.ReportedID, r.ID
	}
	stats, err := s.Store.TargetStats(ctx, targetIDs)
	if err != nil {
		return nil, err
	}
	states, err := s.Accounts.States(ctx, targetIDs)
	if err != nil {
		return nil, err
	}
	claims, err := s.ClaimsFor(ctx, enum.QueueItemTypeReport, reportIDs)
	if err != nil {
		return nil, err
	}
	out := make([]ReportItem, len(rows))
	for i, r := range rows {
		st := states[r.ReportedID]
		status := "UNKNOWN"
		if st.Exists {
			status = string(st.Status)
		}
		item := ReportItem{ID: r.ID, ReporterID: r.ReporterID, ReportedID: r.ReportedID, Reasons: r.Reasons, Details: r.Details,
			Context: enum.ReportContext(r.Context), ConversationID: r.ConversationID, Status: r.Status, Priority: r.Priority, LowTrust: r.IsLowTrust,
			Resolution: r.Resolution, ResolvedBy: r.ResolvedByID, ResolvedAt: r.ResolvedAt, CreatedAt: r.CreatedAt,
			TargetAutoHidden: stats[r.ReportedID].AutoHidden, TargetOpenReport: stats[r.ReportedID].OpenReports, TargetStatus: status, TargetFirstName: st.FirstName}
		if c, ok := claims[r.ID]; ok {
			item.Claim = &c
		}
		out[i] = item
	}
	return out, nil
}

// ReportQueue lists reports: auto-hidden targets first, then urgent, then the target's open
// reports, low-trust last, oldest first (MOD-31). status "" means open (OPEN and IN_REVIEW).
func (s *Service) ReportQueue(ctx context.Context, status enum.ReportStatus, reason string, in paging.Input) (paging.Page[ReportItem], error) {
	offset, err := OffsetOf(in)
	if err != nil {
		return paging.Page[ReportItem]{}, err
	}
	statuses := model.OpenReportStatuses
	if status != "" {
		statuses = []enum.ReportStatus{status}
	}
	rows, err := s.Store.ReportQueue(ctx, statuses, reason, offset, in.Size()+1)
	if err != nil {
		return paging.Page[ReportItem]{}, err
	}
	items, err := s.reportItems(ctx, rows[:min(len(rows), in.Size())])
	if err != nil {
		return paging.Page[ReportItem]{}, err
	}
	if len(rows) > in.Size() {
		items = append(items, ReportItem{})
	}
	return OffsetPage(items, in, offset)
}

// QueueCounts are the numbers of MOD-92.
type QueueCounts struct {
	ReportsByStatus             []StatusCount `json:"reportsByStatus"`
	AutoHidden                  int           `json:"autoHidden"`
	PendingPhotos               int           `json:"pendingPhotos"`
	OldestOpenReportAt          *time.Time    `json:"oldestOpenReportAt"`
	OldestPendingPhotoAt        *time.Time    `json:"oldestPendingPhotoAt"`
	MyClaims                    int           `json:"myClaims"`
	OpenFlags                   int           `json:"openFlags"`
	PendingVerifications        int           `json:"pendingVerifications"`
	OldestPendingVerificationAt *time.Time    `json:"oldestPendingVerificationAt"`
	PendingAppeals              int           `json:"pendingAppeals"`
}

// StatusCount is a report count per status.
type StatusCount struct {
	Status enum.ReportStatus `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Count  int               `json:"count"`
}

// QueueCounts feeds the admin home and the queue tabs.
func (s *Service) QueueCounts(ctx context.Context, moderatorID string) (QueueCounts, error) {
	c, err := s.Store.Counts(ctx)
	if err != nil {
		return QueueCounts{}, err
	}
	mine, err := s.Store.CountLiveClaims(ctx, moderatorID, s.Clock.Now())
	if err != nil {
		return QueueCounts{}, err
	}
	out := QueueCounts{AutoHidden: c.AutoHidden, PendingPhotos: c.PendingPhotos, OldestOpenReportAt: c.OldestOpenReportAt, OldestPendingPhotoAt: c.OldestPendingPhotoAt,
		MyClaims: mine, OpenFlags: c.OpenFlags, PendingVerifications: c.PendingVerifications, OldestPendingVerificationAt: c.OldestPendingVerificationAt, PendingAppeals: c.PendingAppeals}
	for _, st := range enum.ReportStatusValues {
		out.ReportsByStatus = append(out.ReportsByStatus, StatusCount{Status: st, Count: c.ReportsByStatus[st]})
	}
	return out, nil
}

type evidenceObject struct {
	Key    string `json:"key"`
	Bucket string `json:"bucket"`
}

// Report is the case page; opening it logs evidence.view (MOD-27).
func (s *Service) Report(ctx context.Context, actorID, id string, canReadEvidence bool) (ReportDetail, error) {
	r, err := s.Store.ReportByID(ctx, id)
	if err != nil {
		return ReportDetail{}, err
	}
	if r == nil {
		return ReportDetail{}, model.ErrNotFound
	}
	snaps, err := s.Store.ReportSnapshots(ctx, r.ID)
	if err != nil {
		return ReportDetail{}, err
	}
	others, err := s.Store.ReportsOfTarget(ctx, r.ReportedID, r.ID, 50)
	if err != nil {
		return ReportDetail{}, err
	}
	actions, err := s.Store.ActionsOf(ctx, r.ReportedID, 50)
	if err != nil {
		return ReportDetail{}, err
	}
	items, err := s.reportItems(ctx, append([]model.Report{*r}, others...))
	if err != nil {
		return ReportDetail{}, err
	}
	states, err := s.Accounts.States(ctx, []string{r.ReporterID})
	if err != nil {
		return ReportDetail{}, err
	}
	d := ReportDetail{ReportItem: items[0], ReporterFirstName: states[r.ReporterID].FirstName, TargetReports: items[1:], Evidence: []Evidence{}, TargetActions: make([]Action, len(actions))}
	for i, a := range actions {
		d.TargetActions[i] = toAction(a)
	}
	hasChat := false
	for _, sn := range snaps {
		ev := Evidence{ID: sn.ID, Photos: []EvidencePhoto{}, ChatPhotos: []EvidencePhoto{}, ChatVoices: []EvidencePhoto{}, CreatedAt: sn.CreatedAt}
		if sn.ProfileSnapshot != nil {
			ev.ProfileSnapshot = json.RawMessage(*sn.ProfileSnapshot)
			var p struct {
				Photos []struct {
					PhotoID string `json:"photoId"`
					Key     string `json:"key"`
					Bucket  string `json:"bucket"`
				} `json:"photos"`
			}
			if json.Unmarshal(ev.ProfileSnapshot, &p) == nil {
				for _, ph := range p.Photos {
					id := ph.PhotoID
					ev.Photos = s.appendSigned(ctx, ev.Photos, &id, ph.Key)
				}
			}
		}
		if sn.ChatSnapshot != nil && canReadEvidence {
			hasChat = true
			ev.ChatSnapshot = json.RawMessage(*sn.ChatSnapshot)
			var c struct {
				Messages []struct {
					ID    string          `json:"id"`
					Photo *evidenceObject `json:"photo"`
					Voice *evidenceObject `json:"voice"`
				} `json:"messages"`
			}
			if json.Unmarshal(ev.ChatSnapshot, &c) == nil {
				for _, m := range c.Messages {
					id := m.ID
					if m.Photo != nil {
						ev.ChatPhotos = s.appendSigned(ctx, ev.ChatPhotos, &id, m.Photo.Key)
					}
					if m.Voice != nil {
						ev.ChatVoices = s.appendSigned(ctx, ev.ChatVoices, &id, m.Voice.Key)
					}
				}
			}
		}
		d.Evidence = append(d.Evidence, ev)
	}
	_ = s.record(ctx, auditEvent{Actor: actorID, Action: actionEvidenceView, Entity: entityReport, EntityID: r.ID, Target: r.ReportedID,
		After: map[string]any{"reportedId": r.ReportedID, "chat": canReadEvidence && hasChat}})
	return d, nil
}

func (s *Service) appendSigned(ctx context.Context, list []EvidencePhoto, id *string, key string) []EvidencePhoto {
	url, err := s.Signer.PresignGet(ctx, key, model.ImageURLTTL)
	if err != nil {
		s.Log.WarnContext(ctx, "moderation: signing evidence failed", "key", key, "err", err)
		return list
	}
	return append(list, EvidencePhoto{PhotoID: id, URL: url})
}

// ResolveReportInput closes a report (MOD-15, MOD-31).
type ResolveReportInput struct {
	ReportID      string
	Decision      enum.ReportDecision
	DismissReason enum.DismissReason
	Note          string
	// Action is the sanction of an ACTION decision; UserID and ReportID are filled in.
	Action *ActInput
}

// ResolveReport dismisses one report, or applies a sanction and closes every open report on the
// target in the same transaction. Refused while another moderator holds the report (MOD-12).
func (s *Service) ResolveReport(ctx context.Context, actorID string, in ResolveReportInput) (ReportItem, error) {
	r, err := s.Store.ReportByID(ctx, in.ReportID)
	if err != nil {
		return ReportItem{}, err
	}
	if r == nil {
		return ReportItem{}, model.ErrNotFound
	}
	if r.Status != enum.ReportStatusOpen && r.Status != enum.ReportStatusInReview {
		return ReportItem{}, model.ErrAlreadyResolved
	}
	note := strings.TrimSpace(in.Note)
	if len(note) < model.NoteMin {
		return ReportItem{}, model.ErrNoteRequired
	}
	if err := s.AssertFree(ctx, actorID, enum.QueueItemTypeReport, []string{r.ID}); err != nil {
		return ReportItem{}, err
	}
	now := s.Clock.Now()
	if in.Decision == enum.ReportDecisionDismiss {
		resolution := string(enum.DismissReasonNoAction)
		if in.DismissReason != "" {
			resolution = string(in.DismissReason)
		}
		err := s.Store.InTx(ctx, func(ctx context.Context) error {
			closed, err := s.Store.CloseReport(ctx, r.ID, enum.ReportStatusDismissed, resolution, actorID, now)
			if err != nil {
				return err
			}
			if !closed {
				return model.ErrAlreadyResolved
			}
			return s.Store.DropClaims(ctx, enum.QueueItemTypeReport, []string{r.ID})
		})
		if err != nil {
			return ReportItem{}, err
		}
		_ = s.record(ctx, auditEvent{Actor: actorID, Action: actionReportResolve, Entity: entityReport, EntityID: r.ID, Target: r.ReportedID,
			Before: map[string]any{"status": r.Status},
			After:  map[string]any{"status": enum.ReportStatusDismissed, "resolution": resolution, "note": note, "reportedId": r.ReportedID}})
		if open, err := s.Store.CountOpenReports(ctx, r.ReportedID); err == nil && open == 0 {
			s.liftAutoHide(ctx, r.ReportedID, "DISMISS")
		}
	} else {
		if in.Action == nil {
			return ReportItem{}, model.ErrActionRequired
		}
		act := *in.Action
		act.UserID, act.Note, act.ReportID = r.ReportedID, note, r.ID
		var closedIDs []string
		taken, err := s.Act(ctx, actorID, act, func(ctx context.Context, a model.Action) error {
			open, err := s.Store.OpenReportsOfTarget(ctx, r.ReportedID)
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
			if err := s.Store.CloseReports(ctx, closedIDs, enum.ReportStatusActioned, string(a.Type), actorID, now); err != nil {
				return err
			}
			return s.Store.DropClaims(ctx, enum.QueueItemTypeReport, closedIDs)
		})
		if err != nil {
			return ReportItem{}, err
		}
		_ = s.record(ctx, auditEvent{Actor: actorID, Action: actionReportResolve, Entity: entityReport, EntityID: r.ID, Target: r.ReportedID,
			Before: map[string]any{"status": r.Status},
			After:  map[string]any{"status": enum.ReportStatusActioned, "resolution": taken.Type, "actionId": taken.ID, "note": note, "reportedId": r.ReportedID, "closedReportIds": closedIDs}})
	}
	updated, err := s.Store.ReportByID(ctx, r.ID)
	if err != nil || updated == nil {
		return ReportItem{}, err
	}
	items, err := s.reportItems(ctx, []model.Report{*updated})
	if err != nil {
		return ReportItem{}, err
	}
	return items[0], nil
}

// liftAutoHide ends an auto-hide: the flag resolves and HIDDEN returns to ACTIVE (SAF-22, SAF-37).
func (s *Service) liftAutoHide(ctx context.Context, userID, resolution string) {
	if err := s.Store.ResolveAutoHide(ctx, userID, resolution, s.Clock.Now()); err != nil {
		s.Log.ErrorContext(ctx, "moderation: lifting an auto-hide failed", "userId", userID, "err", err)
		return
	}
	states, err := s.Accounts.States(ctx, []string{userID})
	if err != nil || states[userID].Status != enum.MemberStatusHidden {
		return
	}
	if err := s.Accounts.SetStatus(ctx, userID, enum.MemberStatusActive, states[userID].SuspendedUntil); err != nil {
		s.Log.ErrorContext(ctx, "moderation: reactivating a member failed", "userId", userID, "err", err)
	}
}

// FlagItem is an unresolved flag in the queue (MOD-39).
type FlagItem struct {
	ID         string                  `json:"id"`
	UserID     string                  `json:"userId"`
	UserName   *string                 `json:"userName"`
	UserStatus *string                 `json:"userStatus"`
	Type       enum.UserFlagType       `json:"type" enum:"LIKE_EVERYONE,RATE_LIMITED,AUTO_HIDDEN,PHOTO_REJECTIONS,OFFENSIVE_MESSAGES"`
	Priority   enum.ModerationPriority `json:"priority" enum:"NORMAL,URGENT"`
	Details    json.RawMessage         `json:"details" type:"object" nullable:"true"`
	Resolution *string                 `json:"resolution"`
	CreatedAt  time.Time               `json:"createdAt"`
	ResolvedAt *time.Time              `json:"resolvedAt"`
}

func (s *Service) flagItems(ctx context.Context, rows []model.Flag) ([]FlagItem, error) {
	idsList := make([]string, len(rows))
	for i, f := range rows {
		idsList[i] = f.UserID
	}
	states, err := s.Accounts.States(ctx, idsList)
	if err != nil {
		return nil, err
	}
	out := make([]FlagItem, len(rows))
	for i, f := range rows {
		item := FlagItem{ID: f.ID, UserID: f.UserID, Type: f.Type, Priority: f.Priority, Resolution: f.Resolution, CreatedAt: f.CreatedAt, ResolvedAt: f.ResolvedAt}
		if f.Details != nil {
			item.Details = json.RawMessage(*f.Details)
		}
		if st := states[f.UserID]; st.Exists {
			item.UserName = st.FirstName
			status := string(st.Status)
			item.UserStatus = &status
		}
		out[i] = item
	}
	return out, nil
}

// FlagQueue lists unresolved flags, urgent first, then oldest (MOD-39).
func (s *Service) FlagQueue(ctx context.Context, typ enum.UserFlagType, in paging.Input) (paging.Page[FlagItem], error) {
	offset, err := OffsetOf(in)
	if err != nil {
		return paging.Page[FlagItem]{}, err
	}
	rows, err := s.Store.Flags(ctx, typ, offset, in.Size()+1)
	if err != nil {
		return paging.Page[FlagItem]{}, err
	}
	items, err := s.flagItems(ctx, rows[:min(len(rows), in.Size())])
	if err != nil {
		return paging.Page[FlagItem]{}, err
	}
	if len(rows) > in.Size() {
		items = append(items, FlagItem{})
	}
	return OffsetPage(items, in, offset)
}

// DismissFlag closes one open flag; dismissing AUTO_HIDDEN also lifts the hide (SAF-22).
func (s *Service) DismissFlag(ctx context.Context, actorID, id string) (FlagItem, error) {
	f, err := s.Store.FlagByID(ctx, id)
	if err != nil {
		return FlagItem{}, err
	}
	if f == nil {
		return FlagItem{}, model.ErrNotFound
	}
	if f.ResolvedAt != nil {
		return FlagItem{}, model.ErrAlreadyResolved
	}
	if f.Type == enum.UserFlagTypeAutoHidden {
		s.liftAutoHide(ctx, f.UserID, "DISMISS")
	} else if err := s.Store.ResolveFlag(ctx, f.ID, "DISMISS", s.Clock.Now()); err != nil {
		return FlagItem{}, err
	}
	_ = s.record(ctx, auditEvent{Actor: actorID, Action: actionFlagDismiss, Entity: entityUserFlag, EntityID: f.ID, Target: f.UserID,
		Before: map[string]any{"type": f.Type, "details": f.Details}, After: map[string]any{"resolution": "DISMISS"}})
	updated, err := s.Store.FlagByID(ctx, id)
	if err != nil || updated == nil {
		return FlagItem{}, err
	}
	items, err := s.flagItems(ctx, []model.Flag{*updated})
	if err != nil {
		return FlagItem{}, err
	}
	return items[0], nil
}

// DayCounts are the reports filed and the bans taken in [start, end) for the dashboard.
func (s *Service) DayCounts(ctx context.Context, start, end time.Time) (reports, bans int, err error) {
	if reports, err = s.Store.CountReportsBetween(ctx, start, end); err != nil {
		return 0, 0, err
	}
	bans, err = s.Store.CountActionsBetween(ctx, enum.ModerationActionTypeBan, start, end)
	return reports, bans, err
}

// ReportsSectionData is the "reports" block of a member's detail page: reports and flags against them.
type ReportsSectionData struct {
	Reports []AppealReport `json:"reports" doc:"Reports against the member"`
	Made    []ReportMade   `json:"made" doc:"Reports the member filed"`
	Flags   []FlagItem     `json:"flags"`
}

// ReportMade is a report the member filed against someone else.
type ReportMade struct {
	ID          string            `json:"id"`
	OtherUserID string            `json:"otherUserId" doc:"The reported member"`
	Reasons     []string          `json:"reasons"`
	Status      enum.ReportStatus `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Resolution  *string           `json:"resolution"`
	CreatedAt   time.Time         `json:"createdAt"`
	ResolvedAt  *time.Time        `json:"resolvedAt"`
}

// ReportsSection lists the reports (newest 50) and flags against a member.
func (s *Service) ReportsSection(ctx context.Context, userID string) (ReportsSectionData, error) {
	rows, err := s.Store.ReportsAbout(ctx, userID, 50)
	if err != nil {
		return ReportsSectionData{}, err
	}
	rids := make([]string, len(rows))
	for i, r := range rows {
		rids[i] = r.ID
	}
	counts, err := s.Store.EvidenceCounts(ctx, rids)
	if err != nil {
		return ReportsSectionData{}, err
	}
	out := ReportsSectionData{Reports: make([]AppealReport, len(rows))}
	for i, r := range rows {
		out.Reports[i] = AppealReport{ID: r.ID, Reasons: r.Reasons, Details: r.Details, Status: r.Status, Resolution: r.Resolution, EvidenceCount: counts[r.ID], CreatedAt: r.CreatedAt}
	}
	made, err := s.Store.ReportsBy(ctx, userID, 50)
	if err != nil {
		return ReportsSectionData{}, err
	}
	out.Made = make([]ReportMade, len(made))
	for i, r := range made {
		out.Made[i] = ReportMade{ID: r.ID, OtherUserID: r.ReportedID, Reasons: r.Reasons, Status: r.Status, Resolution: r.Resolution, CreatedAt: r.CreatedAt, ResolvedAt: r.ResolvedAt}
	}
	flags, err := s.Store.FlagsOf(ctx, userID, 50)
	if err != nil {
		return ReportsSectionData{}, err
	}
	if out.Flags, err = s.flagItems(ctx, flags); err != nil {
		return ReportsSectionData{}, err
	}
	return out, nil
}
