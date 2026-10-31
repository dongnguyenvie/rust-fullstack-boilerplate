package storage

import (
	"context"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/biz"
	"api/module/moderation/model"
)

// QueueTotals implements biz.Store (MOD-92): the appeal queue.
func (s *Store) QueueTotals(ctx context.Context) (biz.QueueTotals, error) {
	var t biz.QueueTotals
	var err error
	t.PendingAppeals, err = count(dbtx.Conn(ctx, s.db).Model(&model.Appeal{}).Where("status = ?", string(enum.AppealStatusPending)))
	return t, err
}
