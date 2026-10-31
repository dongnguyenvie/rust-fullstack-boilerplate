package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "matches"

// JobExpire is matches.expire (MAT-62): a match ends at expires_at unless someone wrote.
const JobExpire = "matches.expire"

// ExpireJob is the payload of JobExpire: the id carries the time so an extend gets a new job.
type ExpireJob struct {
	MatchID string `json:"matchId"`
	// ExpiresAt is the expiry in Unix milliseconds the job was scheduled for.
	ExpiresAt int64 `json:"expiresAt"`
}

// JobExpirySweep is the hourly backstop for lost expiry jobs (MAT-62), run on ScheduleExpirySweep.
const (
	JobExpirySweep      = "matches.expiry-sweep"
	ScheduleExpirySweep = "matches-expiry-sweep"
	CronExpirySweep     = "0 * * * *"
)
