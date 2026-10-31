package model

import "time"

// Admin account rules (ACC-80..85).
const (
	AccessTTL = 15 * time.Minute
	// SessionTTL is absolute: refresh rotates the token but never extends the session.
	SessionTTL = 12 * time.Hour
	// ChallengeTTL is the life of the sign-in challenge between password and TOTP.
	ChallengeTTL = 5 * time.Minute
	// ChallengeAudience is the token audience of the challenge, apart from member and admin.
	ChallengeAudience = "admin-challenge"

	// MaxFailures inside FailureWindow lock the account for LockDuration (ACC-83).
	MaxFailures   = 5
	FailureWindow = 15 * time.Minute
	LockDuration  = 15 * time.Minute

	RecoveryCodeCount = 10
	PasswordMinLength = 12
	TotpIssuer        = "Heart Flint"
)

// Page sizes of the console lists.
const (
	UsersPageSize = 25
	AuditPageSize = 50
	MaxPageSize   = 100
)

// ChallengePurpose is what a sign-in challenge may be used for.
type ChallengePurpose string

// ChallengePurpose values.
const (
	PurposeVerify ChallengePurpose = "verify"
	PurposeEnrol  ChallengePurpose = "enrol"
)

// Metrics (ADM-40..46).
const (
	// MetricsTimeZone is the zone of the business days (UTC+7, no daylight saving).
	MetricsTimeZone = "Asia/Ho_Chi_Minh"
	// MetricsMaxRangeDays is the longest adminMetrics range, inclusive.
	MetricsMaxRangeDays = 366
	// MetricsBackfillDays is the default length of the backfill job.
	MetricsBackfillDays = 90
)

// Job names and the cron of the nightly aggregation (00:10 in UTC+7).
const (
	JobMetricsDaily    = "admin.metrics.daily"
	JobMetricsBackfill = "admin.metrics.backfill"
	CronMetricsDaily   = "10 17 * * *"
)
