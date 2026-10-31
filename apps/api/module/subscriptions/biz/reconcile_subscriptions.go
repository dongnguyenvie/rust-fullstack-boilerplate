package biz

import (
	"context"
	"errors"

	"api/module/subscriptions/model"
)

// Reconcile is SUB-14: every live subscription is re-read from its store so a missed
// notification heals. A store outage skips that subscription; the next run retries.
func (s *Subscriptions) Reconcile(ctx context.Context) (int, error) {
	count, after := 0, ""
	for {
		// On hold is included: the member may have paid since and a notification may be lost.
		page, err := s.store.LiveTransactions(ctx, after, model.ReconcilePage)
		if err != nil {
			return count, err
		}
		for i := range page {
			t := &page[i]
			if err := s.refresh(ctx, t); err != nil && !errors.Is(err, errPending) {
				s.d.Log.WarnContext(ctx, "subscriptions: reconcile failed", "store", t.Store, "transaction", t.ID, "err", err)
				continue
			}
			count++
		}
		if len(page) < model.ReconcilePage {
			return count, nil
		}
		after = page[len(page)-1].ID
	}
}
