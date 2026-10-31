package biz

import (
	"context"

	"api/common/paging"
	"api/internal/enum"
)

// FlagQueue lists unresolved flags, urgent first, then oldest (MOD-39).
type FlagQueue struct{ d Deps }

// NewFlagQueue returns the use case.
func NewFlagQueue(_ Store, d Deps) *FlagQueue { return &FlagQueue{d: d} }

// Run is one page; typ "" is every type.
func (u *FlagQueue) Run(ctx context.Context, typ enum.UserFlagType, in paging.Input) (paging.Page[FlagItem], error) {
	offset, err := OffsetOf(in)
	if err != nil {
		return paging.Page[FlagItem]{}, err
	}
	rows, err := u.d.Flags.FlagQueue(ctx, typ, offset, in.Size()+1)
	if err != nil {
		return paging.Page[FlagItem]{}, err
	}
	items, err := flagItems(ctx, u.d, rows[:min(len(rows), in.Size())])
	if err != nil {
		return paging.Page[FlagItem]{}, err
	}
	if len(rows) > in.Size() {
		items = append(items, FlagItem{})
	}
	return OffsetPage(items, in, offset)
}
