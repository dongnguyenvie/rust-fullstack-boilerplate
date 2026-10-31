package biz

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"strings"
	"time"
	"unicode/utf8"

	"api/common/apperror"
	"api/common/ids"
	"api/common/paging"
	"api/common/reqctx"
	"api/component/mailer/templates"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/moderation/model"
)

// AppealOffer is what a refused sign-in says about appealing (MOD-81).
type AppealOffer struct {
	Status         enum.AppealStatus `json:"appealStatus" enum:"NONE,PENDING,UPHELD,OVERTURNED,UNAVAILABLE"`
	ReasonCategory *string           `json:"reasonCategory"`
	// Token is set only when Status is NONE: random, single-use, 30 minutes.
	Token *string `json:"appealToken"`
}

type appealClaim struct {
	UserID   string `json:"userId"`
	ActionID string `json:"actionId"`
}

func tokenKey(token string) string {
	sum := sha256.Sum256([]byte(token))
	return "sanction-appeal:" + hex.EncodeToString(sum[:])
}

func unavailable(reason *string) AppealOffer {
	return AppealOffer{Status: enum.AppealStatusUnavailable, ReasonCategory: reason}
}

// OfferForUser is the offer of the member's current sanction (MOD-80, MOD-81).
func (s *Service) OfferForUser(ctx context.Context, userID string) (AppealOffer, error) {
	states, err := s.Accounts.States(ctx, []string{userID})
	if err != nil {
		return AppealOffer{}, err
	}
	var typ enum.ModerationActionType
	switch states[userID].Status {
	case enum.MemberStatusBanned:
		typ = enum.ModerationActionTypeBan
	case enum.MemberStatusSuspended:
		typ = enum.ModerationActionTypeSuspend
	default:
		return unavailable(nil), nil
	}
	a, err := s.Store.LatestAction(ctx, userID, typ)
	if err != nil {
		return AppealOffer{}, err
	}
	return s.offerFor(ctx, a)
}

// OfferForBan is the offer of a ban-list hit; a hand-added entry has nothing to appeal.
func (s *Service) OfferForBan(ctx context.Context, q BanQuery) (AppealOffer, error) {
	hit, err := s.FindBan(ctx, q)
	if err != nil {
		return AppealOffer{}, err
	}
	if hit == nil || hit.ActionID == nil {
		var reason *string
		if hit != nil {
			reason = &hit.Reason
		}
		return unavailable(reason), nil
	}
	a, err := s.Store.ActionByID(ctx, *hit.ActionID)
	if err != nil {
		return AppealOffer{}, err
	}
	return s.offerFor(ctx, a)
}

func (s *Service) offerFor(ctx context.Context, a *model.Action) (AppealOffer, error) {
	if a == nil {
		return unavailable(nil), nil
	}
	reason := a.Reason
	appeal, err := s.Store.AppealByAction(ctx, a.ID)
	if err != nil {
		return AppealOffer{}, err
	}
	if appeal != nil {
		return AppealOffer{Status: appeal.Status, ReasonCategory: &reason}, nil
	}
	if a.Type == enum.ModerationActionTypeBan && a.Reason == model.UnappealableReason {
		return unavailable(&reason), nil
	}
	return AppealOffer{Status: enum.AppealStatusNone, ReasonCategory: &reason, Token: s.issueToken(ctx, appealClaim{UserID: a.UserID, ActionID: a.ID})}, nil
}

// issueToken stores the claim under the SHA-256 of a random token; nil when the cache is down
// (no form this time, signing in again retries).
func (s *Service) issueToken(ctx context.Context, c appealClaim) *string {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return nil
	}
	token := base64.RawURLEncoding.EncodeToString(buf)
	raw, _ := json.Marshal(c)
	if err := s.Cache.Set(ctx, tokenKey(token), raw, model.AppealTokenTTL); err != nil {
		s.Log.WarnContext(ctx, "moderation: storing an appeal token failed", "err", err)
		return nil
	}
	return &token
}

// redeem returns the claim of a token and burns it.
func (s *Service) redeem(ctx context.Context, token string) (*appealClaim, error) {
	raw, ok, err := s.Cache.Get(ctx, tokenKey(token))
	if err != nil || !ok {
		return nil, err
	}
	if err := s.Cache.Delete(ctx, tokenKey(token)); err != nil {
		return nil, err
	}
	var c appealClaim
	if json.Unmarshal(raw, &c) != nil {
		return nil, nil
	}
	return &c, nil
}

// SubmittedAppeal is the member's receipt (MOD-82).
type SubmittedAppeal struct {
	ID           string                    `json:"id"`
	Status       enum.AppealStatus         `json:"status" enum:"PENDING,UPHELD,OVERTURNED"`
	SanctionType enum.ModerationActionType `json:"sanctionType" enum:"BAN,SUSPEND"`
	CreatedAt    time.Time                 `json:"createdAt"`
}

var sanctionStatus = map[enum.ModerationActionType]enum.MemberStatus{
	enum.ModerationActionTypeBan:     enum.MemberStatusBanned,
	enum.ModerationActionTypeSuspend: enum.MemberStatusSuspended,
}

// stillApplies reports the member still under this kind of sanction (a suspension that ran out
// no longer is).
func (s *Service) stillApplies(ctx context.Context, userID string, typ enum.ModerationActionType) (bool, error) {
	want, ok := sanctionStatus[typ]
	if !ok {
		return false, nil
	}
	states, err := s.Accounts.States(ctx, []string{userID})
	if err != nil {
		return false, err
	}
	st := states[userID]
	if !st.Exists || st.Status != want {
		return false, nil
	}
	return want != enum.MemberStatusSuspended || st.SuspendedUntil == nil || st.SuspendedUntil.After(s.Clock.Now()), nil
}

// SubmitAppeal files an appeal with the sign-in's token (MOD-82). 5 submissions per IP per hour.
func (s *Service) SubmitAppeal(ctx context.Context, token, message, locale string) (SubmittedAppeal, error) {
	ip := reqctx.ClientFrom(ctx).IP
	res, err := s.Limiter.Allow(ctx, "appeal:"+ip, ratelimit.Rule{Limit: model.AppealRateMax, Window: model.AppealRateWindow})
	if err != nil {
		return SubmittedAppeal{}, err
	}
	if !res.Allowed {
		return SubmittedAppeal{}, apperror.RateLimited()
	}
	message = strings.TrimSpace(message)
	if n := utf8.RuneCountInString(message); n < model.AppealMessageMin || n > model.AppealMessageMax {
		return SubmittedAppeal{}, model.ErrMessageLength
	}
	claim, err := s.redeem(ctx, strings.TrimSpace(token))
	if err != nil {
		return SubmittedAppeal{}, err
	}
	if claim == nil {
		return SubmittedAppeal{}, model.ErrAppealToken
	}
	action, err := s.Store.ActionByID(ctx, claim.ActionID)
	if err != nil {
		return SubmittedAppeal{}, err
	}
	if action == nil || action.UserID != claim.UserID {
		return SubmittedAppeal{}, model.ErrAppealToken
	}
	if existing, err := s.Store.AppealByAction(ctx, action.ID); err != nil {
		return SubmittedAppeal{}, err
	} else if existing != nil {
		return SubmittedAppeal{}, model.ErrAlreadyAppealed
	}
	applies, err := s.stillApplies(ctx, action.UserID, action.Type)
	if err != nil {
		return SubmittedAppeal{}, err
	}
	if !applies || (action.Type == enum.ModerationActionTypeBan && action.Reason == model.UnappealableReason) {
		return SubmittedAppeal{}, model.ErrNotEligible
	}
	loc := string(enum.LocaleEn)
	if locale == string(enum.LocaleVi) {
		loc = locale
	}
	now := s.Clock.Now()
	a := model.Appeal{ID: ids.New(), UserID: action.UserID, ActionID: action.ID, SanctionType: string(action.Type), Message: message, Locale: loc,
		Status: enum.AppealStatusPending, CreatedAt: now, UpdatedAt: now}
	if ip != "" {
		a.IP = &ip
	}
	created, err := s.Store.CreateAppeal(ctx, &a)
	if err != nil {
		return SubmittedAppeal{}, err
	}
	if !created {
		return SubmittedAppeal{}, model.ErrAlreadyAppealed
	}
	s.Log.InfoContext(ctx, "moderation: appeal submitted", "appealId", a.ID, "userId", a.UserID, "actionId", a.ActionID)
	return SubmittedAppeal{ID: a.ID, Status: a.Status, SanctionType: action.Type, CreatedAt: a.CreatedAt}, nil
}

// AppealReport is a report on the appealing member, shown with the appeal (MOD-84).
type AppealReport struct {
	ID            string            `json:"id"`
	Reasons       []string          `json:"reasons"`
	Details       *string           `json:"details"`
	Status        enum.ReportStatus `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Resolution    *string           `json:"resolution"`
	EvidenceCount int               `json:"evidenceCount"`
	CreatedAt     time.Time         `json:"createdAt"`
}

// AppealAction is the original sanction of an appeal.
type AppealAction struct {
	ID         string                    `json:"id"`
	Type       enum.ModerationActionType `json:"type" enum:"BAN,SUSPEND"`
	Reason     string                    `json:"reason"`
	Note       string                    `json:"note"`
	ExpiresAt  *time.Time                `json:"expiresAt"`
	ActorID    *string                   `json:"actorId"`
	ActorName  *string                   `json:"actorName"`
	ReportID   *string                   `json:"reportId"`
	BanEntries int                       `json:"banEntries"`
	CreatedAt  time.Time                 `json:"createdAt"`
}

// AppealItem is an appeal in the admin queue.
type AppealItem struct {
	ID         string            `json:"id"`
	Status     enum.AppealStatus `json:"status" enum:"PENDING,UPHELD,OVERTURNED"`
	Message    string            `json:"message"`
	Locale     string            `json:"locale"`
	UserID     string            `json:"userId"`
	UserName   *string           `json:"userName"`
	UserStatus *string           `json:"userStatus"`
	Action     AppealAction      `json:"action"`
	Reports    []AppealReport    `json:"reports"`
	Note       *string           `json:"note"`
	DecidedBy  *string           `json:"decidedBy"`
	DecidedAt  *time.Time        `json:"decidedAt"`
	CreatedAt  time.Time         `json:"createdAt"`
}

// AppealQueue lists appeals of a status: pending oldest first, decided newest first (MOD-84).
func (s *Service) AppealQueue(ctx context.Context, status enum.AppealStatus, in paging.Input) (paging.Page[AppealItem], error) {
	if status == "" {
		status = enum.AppealStatusPending
	}
	offset, err := offsetOf(in)
	if err != nil {
		return paging.Page[AppealItem]{}, err
	}
	rows, err := s.Store.AppealsByStatus(ctx, status, offset, in.Size()+1)
	if err != nil {
		return paging.Page[AppealItem]{}, err
	}
	items, err := s.appealItems(ctx, rows[:min(len(rows), in.Size())])
	if err != nil {
		return paging.Page[AppealItem]{}, err
	}
	if len(rows) > in.Size() { // keep the has-next signal of the extra row
		items = append(items, AppealItem{})
	}
	return offsetPage(items, in, offset)
}

func (s *Service) appealItems(ctx context.Context, rows []model.Appeal) ([]AppealItem, error) {
	if len(rows) == 0 {
		return []AppealItem{}, nil
	}
	userIDs := make([]string, 0, len(rows))
	actionIDs := make([]string, 0, len(rows))
	for _, r := range rows {
		userIDs = append(userIDs, r.UserID)
		actionIDs = append(actionIDs, r.ActionID)
	}
	states, err := s.Accounts.States(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	banCounts, err := s.Store.CountBanEntriesOfAction(ctx, actionIDs)
	if err != nil {
		return nil, err
	}
	out := make([]AppealItem, 0, len(rows))
	for _, r := range rows {
		action, err := s.Store.ActionByID(ctx, r.ActionID)
		if err != nil || action == nil {
			return nil, err
		}
		var actorName *string
		if action.ActorID != nil {
			emails, err := s.Store.StaffEmails(ctx, []string{*action.ActorID})
			if err != nil {
				return nil, err
			}
			if e, ok := emails[*action.ActorID]; ok {
				actorName = &e
			}
		}
		reports, err := s.Store.ReportsAbout(ctx, r.UserID, model.AppealReportsShown)
		if err != nil {
			return nil, err
		}
		rids := make([]string, len(reports))
		for i, rp := range reports {
			rids[i] = rp.ID
		}
		counts, err := s.Store.EvidenceCounts(ctx, rids)
		if err != nil {
			return nil, err
		}
		item := AppealItem{ID: r.ID, Status: r.Status, Message: r.Message, Locale: r.Locale, UserID: r.UserID, Note: r.Note, DecidedBy: r.DecidedByID, DecidedAt: r.DecidedAt, CreatedAt: r.CreatedAt,
			Action:  AppealAction{ID: action.ID, Type: action.Type, Reason: action.Reason, Note: action.Note, ExpiresAt: action.ExpiresAt, ActorID: action.ActorID, ActorName: actorName, ReportID: action.ReportID, BanEntries: banCounts[action.ID], CreatedAt: action.CreatedAt},
			Reports: make([]AppealReport, len(reports))}
		st := states[r.UserID]
		if st.Exists {
			item.UserName = st.Name
			status := string(st.Status)
			item.UserStatus = &status
		}
		for i, rp := range reports {
			item.Reports[i] = AppealReport{ID: rp.ID, Reasons: rp.Reasons, Details: rp.Details, Status: rp.Status, Resolution: rp.Resolution, EvidenceCount: counts[rp.ID], CreatedAt: rp.CreatedAt}
		}
		out = append(out, item)
	}
	return out, nil
}

// DecideAppeal upholds or overturns an appeal (MOD-85..88). The caller has checked report:resolve
// (and user:restore for an overturn).
func (s *Service) DecideAppeal(ctx context.Context, actorID, appealID string, decision enum.AppealDecision, note string) (AppealItem, error) {
	note = strings.TrimSpace(note)
	if len(note) < model.NoteMin {
		return AppealItem{}, model.ErrNoteRequired
	}
	appeal, err := s.Store.AppealByID(ctx, appealID)
	if err != nil {
		return AppealItem{}, err
	}
	if appeal == nil {
		return AppealItem{}, model.ErrNotFound
	}
	if appeal.Status != enum.AppealStatusPending {
		return AppealItem{}, model.ErrAlreadyResolved
	}
	status := enum.AppealStatusUpheld
	if decision == enum.AppealDecisionOverturn {
		status = enum.AppealStatusOverturned
	}
	closeAppeal := func(ctx context.Context) error {
		won, err := s.Store.DecideAppeal(ctx, appeal.ID, status, note, actorID, s.Clock.Now())
		if err != nil {
			return err
		}
		if !won { // another moderator decided it first: roll back, the restore with it
			return model.ErrAlreadyResolved
		}
		return nil
	}
	restored := false
	if decision == enum.AppealDecisionOverturn {
		if restored, err = s.needsRestore(ctx, appeal); err != nil {
			return AppealItem{}, err
		}
	}
	if restored { // MOD-86: the restore and the appeal commit together
		_, err = s.Act(ctx, actorID, ActInput{UserID: appeal.UserID, Type: enum.ModerationActionTypeRestore, Reason: model.AppealOverturnedReason, Note: note},
			func(ctx context.Context, _ model.Action) error { return closeAppeal(ctx) })
	} else {
		err = s.Store.InTx(ctx, closeAppeal)
	}
	if err != nil {
		return AppealItem{}, err
	}
	action := actionAppealUphold
	if status == enum.AppealStatusOverturned {
		action = actionAppealOverturn
	}
	_ = s.record(ctx, auditEvent{Actor: actorID, Action: action, Entity: entityAppeal, EntityID: appeal.ID, Target: appeal.UserID,
		Before: map[string]any{"status": enum.AppealStatusPending},
		After:  map[string]any{"status": status, "note": note, "userId": appeal.UserID, "actionId": appeal.ActionID, "sanctionType": appeal.SanctionType}})
	s.notifyAppeal(ctx, appeal, status)
	s.Log.InfoContext(ctx, "moderation: appeal decided", "appealId", appeal.ID, "status", status, "actor", actorID)

	decided, err := s.Store.AppealByID(ctx, appeal.ID)
	if err != nil || decided == nil {
		return AppealItem{}, err
	}
	items, err := s.appealItems(ctx, []model.Appeal{*decided})
	if err != nil || len(items) == 0 {
		return AppealItem{}, err
	}
	return items[0], nil
}

// needsRestore: a restore is due while the sanction still applies, or while the ban's list
// entries remain.
func (s *Service) needsRestore(ctx context.Context, a *model.Appeal) (bool, error) {
	applies, err := s.stillApplies(ctx, a.UserID, enum.ModerationActionType(a.SanctionType))
	if err != nil || applies {
		return applies, err
	}
	if a.SanctionType != string(enum.ModerationActionTypeBan) {
		return false, nil
	}
	n, err := s.Store.CountBanEntriesOfAction(ctx, []string{a.ActionID})
	return n[a.ActionID] > 0, err
}

// notifyAppeal mails the outcome (MOD-88): generic text, never the note; a member without a real
// address sees it on the next sign-in. A failed mail never fails the decision.
func (s *Service) notifyAppeal(ctx context.Context, a *model.Appeal, status enum.AppealStatus) {
	states, err := s.Accounts.States(ctx, []string{a.UserID})
	st := states[a.UserID]
	if err != nil || !st.Exists || !strings.Contains(st.Email, "@") || strings.HasSuffix(st.Email, ".invalid") {
		return
	}
	locale := a.Locale
	if locale == "" {
		locale = st.Locale
	}
	prefix := ""
	if locale == string(enum.LocaleVi) {
		prefix = "/vi"
	} else {
		locale = string(enum.LocaleEn)
	}
	overturned := status == enum.AppealStatusOverturned
	outcome, link := "upheld", s.Config.PublicWebURL+prefix+"/community-guidelines"
	if overturned {
		outcome, link = "overturned", s.Config.PublicWebURL+"/sign-in"
	}
	sanction := "suspension"
	if a.SanctionType == string(enum.ModerationActionTypeBan) {
		sanction = "ban"
	}
	if err := s.Mail.Send(ctx, "appeal-decided", st.Email, templates.Data{"outcome": outcome, "sanction": sanction, "linkUrl": link, "locale": locale}); err != nil {
		s.Log.WarnContext(ctx, "moderation: appeal mail failed", "appealId", a.ID, "err", err)
	}
}
