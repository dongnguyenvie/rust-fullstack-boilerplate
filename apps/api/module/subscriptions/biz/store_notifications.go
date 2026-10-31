package biz

import (
	"context"
	"errors"

	"api/common/ids"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// claimNotification stores a notification once; false when it was processed or a concurrent
// delivery holds it.
func (s *Subscriptions) claimNotification(ctx context.Context, n *model.StoreNotification) (bool, error) {
	existing, err := s.store.Notification(ctx, enum.SubscriptionStore(n.Store), n.NotificationID)
	if err != nil {
		return false, err
	}
	if existing != nil {
		if existing.ProcessedAt != nil {
			return false, nil
		}
		n.ID = existing.ID
		return true, nil
	}
	err = s.store.CreateNotification(ctx, n)
	if errors.Is(err, ErrDuplicate) {
		return false, nil
	}
	return err == nil, err
}

// userFromAccountToken is the member a purchase's account token names, if they exist.
func (s *Subscriptions) userFromAccountToken(ctx context.Context, token string) (string, error) {
	if !ids.Valid(token) {
		return "", nil
	}
	a, err := s.d.Accounts.Account(ctx, normaliseID(token))
	if err != nil || a == nil {
		return "", err
	}
	return normaliseID(token), nil
}
