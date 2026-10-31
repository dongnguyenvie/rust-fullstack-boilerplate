package biz

import "context"

// NotificationsReadStore is what the notifications reads need from storage.
type NotificationsReadStore interface {
	// LivePhotoCounts are the live (not deleted) photos per member among userIDs, whatever their
	// moderation status (one query); members without one are absent.
	LivePhotoCounts(ctx context.Context, userIDs []string) (map[string]int, error)
}

// NotificationsReads answer the notifications module's photo reads (the NO_PHOTOS segment, MKT-8).
type NotificationsReads struct{ store NotificationsReadStore }

// NewNotificationsReads returns the reads.
func NewNotificationsReads(store NotificationsReadStore) *NotificationsReads {
	return &NotificationsReads{store: store}
}

// LivePhotoCounts are the live photos of userIDs; members without one are absent.
func (r *NotificationsReads) LivePhotoCounts(ctx context.Context, userIDs []string) (map[string]int, error) {
	if len(userIDs) == 0 {
		return map[string]int{}, nil
	}
	return r.store.LivePhotoCounts(ctx, userIDs)
}
