package biz

import "context"

// ModerationReadsStore is what the moderation reads need from storage.
type ModerationReadsStore interface {
	StaffEmails(ctx context.Context, ids []string) (map[string]string, error)
}

// ModerationReads answers the moderation module's reads of staff accounts (the admin port
// ModerationReads): moderators carry no name, the console shows their email (MOD-12, MOD-21).
type ModerationReads struct{ store ModerationReadsStore }

// NewModerationReads returns the reads.
func NewModerationReads(store ModerationReadsStore) *ModerationReads {
	return &ModerationReads{store: store}
}

// StaffEmails implements port.ModerationReads: no ids is an empty map without a query.
func (r *ModerationReads) StaffEmails(ctx context.Context, ids []string) (map[string]string, error) {
	if len(ids) == 0 {
		return map[string]string{}, nil
	}
	return r.store.StaffEmails(ctx, ids)
}
