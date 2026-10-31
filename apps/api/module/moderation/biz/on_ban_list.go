package biz

import "context"

// OnBanList is the "banList" block of a member's detail page (MOD-20).
type OnBanList struct {
	store FindBanStore
	d     Deps
}

// NewOnBanList returns the use case.
func NewOnBanList(store FindBanStore, d Deps) *OnBanList { return &OnBanList{store: store, d: d} }

// Run reports whether any identity of the member is on the ban list.
func (u *OnBanList) Run(ctx context.Context, userID string) (bool, error) {
	_, hashes, err := identityHashes(ctx, u.d, userID)
	if err != nil || len(hashes) == 0 {
		return false, err
	}
	e, err := u.store.FindBanEntry(ctx, hashes)
	return e != nil, err
}
