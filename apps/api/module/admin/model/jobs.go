package model

// Lane is the queue lane of this module's jobs (ENG-476).
const Lane = "admin"

// Jobs and schedules of the metrics aggregation (ADM-41, ADM-42); the cron is 00:10 in UTC+7.
const (
	JobMetricsDaily      = "admin.metrics.daily"
	JobMetricsBackfill   = "admin.metrics.backfill"
	ScheduleMetricsDaily = "admin-metrics-daily"
	CronMetricsDaily     = "10 17 * * *"
	// InitialBackfillID dedupes the start-up backfill while it waits (ADM-42).
	InitialBackfillID = "admin-metrics-backfill-initial"
)

// BackfillJob is the payload of JobMetricsBackfill.
type BackfillJob struct {
	Days int `json:"days"`
}
