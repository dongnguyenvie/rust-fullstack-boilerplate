package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// Notification implements biz.Store.
func (s *Store) Notification(ctx context.Context, store enum.SubscriptionStore, notificationID string) (*model.StoreNotification, error) {
	return dbtx.First[model.StoreNotification](dbtx.Conn(ctx, s.db).Where("store = ? AND notification_id = ?", string(store), notificationID))
}

// CreateNotification implements biz.Store.
func (s *Store) CreateNotification(ctx context.Context, n *model.StoreNotification) error {
	return dup(dbtx.Conn(ctx, s.db).Create(n).Error)
}

// MarkNotificationProcessed implements biz.Store.
func (s *Store) MarkNotificationProcessed(ctx context.Context, id string, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.StoreNotification{}).Where("id = ?", id).Update("processed_at", now).Error
}
