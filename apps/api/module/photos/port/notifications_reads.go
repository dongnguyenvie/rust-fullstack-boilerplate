package port

import (
	"context"

	"api/module/photos/biz"
)

// NotificationsReads answer the notifications module's photo reads.
type NotificationsReads struct{ r *biz.NotificationsReads }

// NewNotificationsReads wraps the reads.
func NewNotificationsReads(r *biz.NotificationsReads) *NotificationsReads {
	return &NotificationsReads{r: r}
}

// LivePhotoCounts are the live photos of userIDs, one query; members without one are absent.
func (a *NotificationsReads) LivePhotoCounts(ctx context.Context, userIDs []string) (map[string]int, error) {
	return a.r.LivePhotoCounts(ctx, userIDs)
}
