package biz

import "context"

// ActiveCallStore is what the member's active call needs from storage.
type ActiveCallStore interface {
	CallsStore
}

// ActiveCall is CHA-118: the member's ringing or ongoing call (app start, push tap, foreground),
// after the stale ones are settled.
type ActiveCall struct{ calls calls }

// NewActiveCall returns the use case.
func NewActiveCall(store ActiveCallStore, d Deps) *ActiveCall {
	return &ActiveCall{calls: newCalls(store, d)}
}

// Run is the latest active call of the member, nil when there is none or it is not reachable.
func (u *ActiveCall) Run(ctx context.Context, userID string) (*CallView, error) {
	if err := u.calls.sweep(ctx, []string{userID}); err != nil {
		return nil, err
	}
	active, err := u.calls.store.ActiveCallsOf(ctx, []string{userID})
	if err != nil || len(active) == 0 {
		return nil, err
	}
	latest := active[0]
	for _, c := range active[1:] {
		if c.CreatedAt.After(latest.CreatedAt) {
			latest = c
		}
	}
	if !u.calls.reader.canAccess(ctx, userID, latest.ConversationID) {
		return nil, nil
	}
	return ptr(callOf(latest, userID)), nil
}
