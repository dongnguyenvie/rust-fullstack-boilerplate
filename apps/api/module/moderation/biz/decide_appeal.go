package biz

import (
	"context"
	"strings"
	"time"

	"api/component/mailer/templates"
	"api/internal/enum"
	"api/module/moderation/model"
)

// DecideAppealStore is what deciding an appeal needs from storage.
type DecideAppealStore interface {
	ActStore
	AppealItemsStore
	AppealByID(ctx context.Context, id string) (*model.Appeal, error)
	// DecideAppeal closes a PENDING appeal; false when someone decided it first.
	DecideAppeal(ctx context.Context, id string, status enum.AppealStatus, note, actorID string, at time.Time) (bool, error)
}

// DecideAppeal upholds or overturns an appeal (MOD-85..88). The caller has checked report:resolve
// (and user:restore for an overturn).
type DecideAppeal struct {
	store DecideAppealStore
	act   *Act
	items appealItems
	audit *Recorder
	d     Deps
}

// NewDecideAppeal returns the use case.
func NewDecideAppeal(store DecideAppealStore, d Deps) *DecideAppeal {
	return &DecideAppeal{store: store, act: NewAct(store, d), items: appealItems{store: store, d: d}, audit: NewRecorder(d), d: d}
}

// Run decides the appeal and returns it as the queue shows it.
func (u *DecideAppeal) Run(ctx context.Context, actorID, appealID string, decision enum.AppealDecision, note string) (AppealItem, error) {
	note = strings.TrimSpace(note)
	if len(note) < model.NoteMin {
		return AppealItem{}, model.ErrNoteRequired
	}
	appeal, err := u.store.AppealByID(ctx, appealID)
	if err != nil {
		return AppealItem{}, err
	}
	if appeal == nil {
		return AppealItem{}, model.ErrNotFound
	}
	if appeal.Status != enum.AppealStatusPending {
		return AppealItem{}, model.ErrAlreadyResolved
	}
	status, audited := enum.AppealStatusUpheld, model.AuditAppealUphold
	if decision == enum.AppealDecisionOverturn {
		status, audited = enum.AppealStatusOverturned, model.AuditAppealOverturn
	}
	if err := u.close(ctx, actorID, appeal, status, note); err != nil {
		return AppealItem{}, err
	}
	_ = u.audit.Record(ctx, model.AuditEntry{Actor: actorID, Action: audited, Entity: model.AuditEntityAppeal, EntityID: appeal.ID, Target: appeal.UserID,
		Before: map[string]any{"status": enum.AppealStatusPending},
		After:  map[string]any{"status": status, "note": note, "userId": appeal.UserID, "actionId": appeal.ActionID, "sanctionType": appeal.SanctionType}})
	u.notify(ctx, appeal, status)
	u.d.Log.InfoContext(ctx, "moderation: appeal decided", "appealId", appeal.ID, "status", status, "actor", actorID)

	decided, err := u.store.AppealByID(ctx, appeal.ID)
	if err != nil || decided == nil {
		return AppealItem{}, err
	}
	item, _, err := u.items.one(ctx, *decided)
	return item, err
}

// close writes the decision; an overturn whose sanction still holds restores the member in the
// same transaction (MOD-86).
func (u *DecideAppeal) close(ctx context.Context, actorID string, appeal *model.Appeal, status enum.AppealStatus, note string) error {
	closeAppeal := func(ctx context.Context) error {
		won, err := u.store.DecideAppeal(ctx, appeal.ID, status, note, actorID, u.d.Clock.Now())
		if err != nil {
			return err
		}
		if !won { // another moderator decided it first: roll back, the restore with it
			return model.ErrAlreadyResolved
		}
		return nil
	}
	restore := false
	if status == enum.AppealStatusOverturned {
		var err error
		if restore, err = u.needsRestore(ctx, appeal); err != nil {
			return err
		}
	}
	if !restore {
		return u.store.InTx(ctx, closeAppeal)
	}
	_, err := u.act.Run(ctx, actorID, ActInput{UserID: appeal.UserID, Type: enum.ModerationActionTypeRestore, Reason: model.AppealOverturnedReason, Note: note},
		func(ctx context.Context, _ model.Action) error { return closeAppeal(ctx) })
	return err
}

// needsRestore: a restore is due while the sanction still applies, or while the ban's list
// entries remain.
func (u *DecideAppeal) needsRestore(ctx context.Context, a *model.Appeal) (bool, error) {
	applies, err := stillApplies(ctx, u.d, a.UserID, enum.ModerationActionType(a.SanctionType))
	if err != nil || applies {
		return applies, err
	}
	if a.SanctionType != string(enum.ModerationActionTypeBan) {
		return false, nil
	}
	n, err := u.store.CountBanEntriesOfAction(ctx, []string{a.ActionID})
	return n[a.ActionID] > 0, err
}

// notify mails the outcome (MOD-88): generic text, never the note; a member without a real
// address sees it on the next sign-in. A failed mail never fails the decision.
func (u *DecideAppeal) notify(ctx context.Context, a *model.Appeal, status enum.AppealStatus) {
	states, err := u.d.Accounts.States(ctx, []string{a.UserID})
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
	outcome, link := "upheld", u.d.Config.PublicWebURL+prefix+"/community-guidelines"
	if status == enum.AppealStatusOverturned {
		outcome, link = "overturned", u.d.Config.PublicWebURL+"/sign-in"
	}
	sanction := "suspension"
	if a.SanctionType == string(enum.ModerationActionTypeBan) {
		sanction = "ban"
	}
	if err := u.d.Mail.Send(ctx, "appeal-decided", st.Email, templates.Data{"outcome": outcome, "sanction": sanction, "linkUrl": link, "locale": locale}); err != nil {
		u.d.Log.WarnContext(ctx, "moderation: appeal mail failed", "appealId", a.ID, "err", err)
	}
}
