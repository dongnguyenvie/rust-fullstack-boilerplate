package biz

import (
	"context"

	"api/module/moderation/model"
)

// ModerationActionsStore is what the action history needs from storage.
type ModerationActionsStore interface {
	// ActionsOf are a member's actions, newest first.
	ActionsOf(ctx context.Context, userID string, limit int) ([]model.Action, error)
}

// ModerationActions is a member's action history (the console and the "sanctions" section).
type ModerationActions struct{ store ModerationActionsStore }

// NewModerationActions returns the use case.
func NewModerationActions(store ModerationActionsStore, _ Deps) *ModerationActions {
	return &ModerationActions{store: store}
}

// Run lists the actions, newest first, at most 100.
func (u *ModerationActions) Run(ctx context.Context, userID string) ([]Action, error) {
	rows, err := u.store.ActionsOf(ctx, userID, 100)
	if err != nil {
		return nil, err
	}
	return actionsOf(rows), nil
}
