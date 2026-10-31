package biz

import "context"

// IsViewing is NTF-2 for the notifications push gate (the port): whether the member has the
// conversation open right now (SetConversationViewing).
type IsViewing struct{ d Deps }

// NewIsViewing returns the read.
func NewIsViewing(_ Store, d Deps) *IsViewing { return &IsViewing{d: d} }

// Run reads the marker; a cache error is "not viewing", so the push goes out.
func (u *IsViewing) Run(ctx context.Context, userID, conversationID string) bool {
	_, ok, err := u.d.Cache.Get(ctx, viewingKey(userID, conversationID))
	return err == nil && ok
}
