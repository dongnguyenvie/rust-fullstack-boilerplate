package biz

import (
	"context"

	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/model"
)

// AppealQueueStore is what the appeal queue needs from storage.
type AppealQueueStore interface {
	AppealItemsStore
	// AppealsByStatus are the appeals of a status: pending oldest first, decided newest first.
	AppealsByStatus(ctx context.Context, status enum.AppealStatus, offset, limit int) ([]model.Appeal, error)
}

// AppealQueue lists the appeals of a status (MOD-84).
type AppealQueue struct {
	store AppealQueueStore
	items appealItems
}

// NewAppealQueue returns the use case.
func NewAppealQueue(store AppealQueueStore, d Deps) *AppealQueue {
	return &AppealQueue{store: store, items: appealItems{store: store, d: d}}
}

// Run is one page; status "" is PENDING.
func (u *AppealQueue) Run(ctx context.Context, status enum.AppealStatus, in paging.Input) (paging.Page[AppealItem], error) {
	if status == "" {
		status = enum.AppealStatusPending
	}
	offset, err := OffsetOf(in)
	if err != nil {
		return paging.Page[AppealItem]{}, err
	}
	rows, err := u.store.AppealsByStatus(ctx, status, offset, in.Size()+1)
	if err != nil {
		return paging.Page[AppealItem]{}, err
	}
	items, err := u.items.of(ctx, rows[:min(len(rows), in.Size())])
	if err != nil {
		return paging.Page[AppealItem]{}, err
	}
	if len(rows) > in.Size() { // keep the has-next signal of the extra row
		items = append(items, AppealItem{})
	}
	return OffsetPage(items, in, offset)
}
