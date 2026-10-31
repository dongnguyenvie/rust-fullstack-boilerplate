package storage

import (
	"context"
	"encoding/json"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/admin/biz"
	"api/module/admin/model"
)

// Range returns the rows of metrics with date in [from, to] (YYYY-MM-DD).
func (s *Store) Range(ctx context.Context, metrics []string, from, to string) ([]biz.StoredMetric, error) {
	var rows []model.DailyMetric
	err := dbtx.Conn(ctx, s.db).
		Where("metric IN ? AND date >= ? AND date <= ?", metrics, from, to).
		Find(&rows).Error
	if err != nil {
		return nil, err
	}
	out := make([]biz.StoredMetric, len(rows))
	for i, r := range rows {
		dims := map[string]string{}
		_ = json.Unmarshal([]byte(r.Dimensions), &dims)
		out[i] = biz.StoredMetric{
			Date: r.Date.Format("2006-01-02"), Metric: r.Metric, DimensionKey: r.DimensionKey,
			Dimensions: dims, Value: r.Value,
		}
	}
	return out, nil
}

// ReplaceDay deletes the rows of metrics on date and inserts rows, in one transaction.
func (s *Store) ReplaceDay(ctx context.Context, date string, metrics []string, rows []biz.StoredMetric, at time.Time) error {
	day, err := time.Parse("2006-01-02", date)
	if err != nil {
		return err
	}
	return s.tx(ctx, func(tx *gorm.DB) error {
		if err := tx.Where("date = ? AND metric IN ?", date, metrics).Delete(&model.DailyMetric{}).Error; err != nil {
			return err
		}
		if len(rows) == 0 {
			return nil
		}
		stored := make([]model.DailyMetric, len(rows))
		for i, r := range rows {
			dims, err := json.Marshal(r.Dimensions)
			if err != nil {
				return err
			}
			if r.Dimensions == nil {
				dims = []byte("{}")
			}
			stored[i] = model.DailyMetric{
				ID: ids.New(), Date: day, Metric: r.Metric, DimensionKey: r.DimensionKey,
				Dimensions: string(dims), Value: r.Value, ComputedAt: at, CreatedAt: at,
			}
		}
		return tx.Create(&stored).Error
	})
}

// MetricsEmpty reports that daily_metrics has no row at all (ADM-42 start-up backfill).
func (s *Store) MetricsEmpty(ctx context.Context) (bool, error) {
	var n int
	err := dbtx.Conn(ctx, s.db).Raw("SELECT count(*) FROM (SELECT 1 FROM daily_metrics LIMIT 1) t").Scan(&n).Error
	return n == 0, err
}
