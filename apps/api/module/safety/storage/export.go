package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/safety/biz"
	"api/module/safety/model"
)

// Export lists the blocks the member made and the reports they filed, oldest first.
func (s *Store) Export(ctx context.Context, userID string) (biz.Export, error) {
	db := dbtx.Conn(ctx, s.db)
	out := biz.Export{Blocks: []biz.ExportBlock{}, Reports: []biz.ExportReport{}}
	var blocks []model.Block
	if err := db.Where("blocker_id = ?", userID).Order("created_at ASC").Find(&blocks).Error; err != nil {
		return out, err
	}
	for _, b := range blocks {
		out.Blocks = append(out.Blocks, biz.ExportBlock{BlockedID: b.BlockedID, At: b.CreatedAt})
	}
	var reports []model.Report
	if err := db.Where("reporter_id = ?", userID).Order("created_at ASC").Find(&reports).Error; err != nil {
		return out, err
	}
	for _, r := range reports {
		out.Reports = append(out.Reports, biz.ExportReport{
			ReportedID: r.ReportedID, Reasons: append([]string{}, r.Reasons...), Details: r.Details,
			Context: string(r.Context), Status: string(r.Status), At: r.CreatedAt,
		})
	}
	return out, nil
}
