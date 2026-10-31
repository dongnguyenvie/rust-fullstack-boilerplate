package biz

import "context"

// SectionStore is what the member page section needs from storage.
type SectionStore interface {
	// Activity counts the member's swipes and likes sent.
	Activity(ctx context.Context, userID string) (swipes, likes int, err error)
}

// Section is the swipes numbers of a member's admin detail page.
type Section struct{ store SectionStore }

// NewSection returns the use case.
func NewSection(store SectionStore, _ Deps) *Section { return &Section{store: store} }

// Run counts the member's swipes and the likes and super likes among them.
func (u *Section) Run(ctx context.Context, userID string) (swipes, likes int, err error) {
	return u.store.Activity(ctx, userID)
}
