package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "discovery"

// Jobs of the `discovery` lane (DIS-120).
const (
	JobTopPicks      = "discovery.top-picks"
	JobTopPicksBatch = "discovery.top-picks-batch"
	// ScheduleTopPicks is the daily Top Picks schedule.
	ScheduleTopPicks = "discovery-top-picks-daily"
	// CronTopPicks is 04:00 Asia/Ho_Chi_Minh (UTC+7, no DST) in UTC.
	CronTopPicks = "0 21 * * *"
)

// TopPicksBatchJob is the payload of discovery.top-picks-batch.
type TopPicksBatchJob struct {
	ViewerIDs []string `json:"viewerIds"`
}
