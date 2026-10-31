package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
)

// AppealAction is the original sanction of an appeal.
type AppealAction struct {
	ID         string
	Type       enum.ModerationActionType
	Reason     string
	Note       string
	ExpiresAt  *time.Time
	ActorID    *string
	ActorName  *string
	ReportID   *string
	BanEntries int
	CreatedAt  time.Time
}

// AppealItem is an appeal in the admin queue (MOD-84).
type AppealItem struct {
	ID         string
	Status     enum.AppealStatus
	Message    string
	Locale     string
	UserID     string
	UserName   *string
	UserStatus *string
	Action     AppealAction
	Reports    []ReportSummary
	Note       *string
	DecidedBy  *string
	DecidedAt  *time.Time
	CreatedAt  time.Time
}

// AppealItemsStore is what rendering appeals needs from storage.
type AppealItemsStore interface {
	ActionsByID(ctx context.Context, ids []string) ([]model.Action, error)
	// CountBanEntriesOfAction are the ban-list entries each action wrote, by action id.
	CountBanEntriesOfAction(ctx context.Context, actionIDs []string) (map[string]int, error)
}

// appealItems renders appeals with their sanction, its moderator, the member and the reports on
// them: one batch per read for the whole page, whatever its size.
type appealItems struct {
	store AppealItemsStore
	d     Deps
}

func (r appealItems) of(ctx context.Context, rows []model.Appeal) ([]AppealItem, error) {
	if len(rows) == 0 {
		return []AppealItem{}, nil
	}
	userIDs := make([]string, 0, len(rows))
	actionIDs := make([]string, 0, len(rows))
	for _, a := range rows {
		userIDs = append(userIDs, a.UserID)
		actionIDs = append(actionIDs, a.ActionID)
	}
	states, err := r.d.Accounts.States(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	actions, actorNames, err := r.actions(ctx, actionIDs)
	if err != nil {
		return nil, err
	}
	banCounts, err := r.store.CountBanEntriesOfAction(ctx, actionIDs)
	if err != nil {
		return nil, err
	}
	reports, err := r.reports(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	out := make([]AppealItem, 0, len(rows))
	for _, a := range rows {
		action, ok := actions[a.ActionID]
		if !ok {
			continue
		}
		item := AppealItem{ID: a.ID, Status: a.Status, Message: a.Message, Locale: a.Locale, UserID: a.UserID, Note: a.Note, DecidedBy: a.DecidedByID, DecidedAt: a.DecidedAt, CreatedAt: a.CreatedAt,
			Action: AppealAction{ID: action.ID, Type: action.Type, Reason: action.Reason, Note: action.Note, ExpiresAt: action.ExpiresAt, ActorID: action.ActorID,
				ReportID: action.ReportID, BanEntries: banCounts[action.ID], CreatedAt: action.CreatedAt},
			Reports: reports[a.UserID]}
		if action.ActorID != nil {
			if e, ok := actorNames[*action.ActorID]; ok {
				item.Action.ActorName = &e
			}
		}
		if item.Reports == nil {
			item.Reports = []ReportSummary{}
		}
		if st := states[a.UserID]; st.Exists {
			item.UserName = st.Name
			status := string(st.Status)
			item.UserStatus = &status
		}
		out = append(out, item)
	}
	return out, nil
}

// actions are the sanctions by id and the emails of their moderators.
func (r appealItems) actions(ctx context.Context, ids []string) (map[string]model.Action, map[string]string, error) {
	rows, err := r.store.ActionsByID(ctx, ids)
	if err != nil {
		return nil, nil, err
	}
	byID := make(map[string]model.Action, len(rows))
	var actors []string
	for _, a := range rows {
		byID[a.ID] = a
		if a.ActorID != nil {
			actors = append(actors, *a.ActorID)
		}
	}
	names, err := r.d.Staff.StaffEmails(ctx, actors)
	return byID, names, err
}

// reports are the newest reports on each member with their evidence counts.
func (r appealItems) reports(ctx context.Context, userIDs []string) (map[string][]ReportSummary, error) {
	rows, err := r.d.Reports.ReportsAbout(ctx, userIDs, model.AppealReportsShown)
	if err != nil {
		return nil, err
	}
	list, err := summaries(ctx, r.d, rows)
	if err != nil {
		return nil, err
	}
	out := map[string][]ReportSummary{}
	for i, row := range rows {
		out[row.ReportedID] = append(out[row.ReportedID], list[i])
	}
	return out, nil
}

// one renders a single appeal; ok false when its sanction is gone.
func (r appealItems) one(ctx context.Context, a model.Appeal) (AppealItem, bool, error) {
	items, err := r.of(ctx, []model.Appeal{a})
	if err != nil || len(items) == 0 {
		return AppealItem{}, false, err
	}
	return items[0], true, nil
}
