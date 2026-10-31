package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "subscriptions"

// Jobs of the housekeeping lane and their schedules.
const (
	JobExpirySweep     = "subscriptions.expiry-sweep"
	JobReconcile       = "subscriptions.reconcile"
	JobReferralsSettle = "subscriptions.referrals-settle"
	// Schedule names (the job a schedule enqueues is the Job above).
	ScheduleExpirySweep     = "subscriptions-expiry-sweep"
	ScheduleReconcile       = "subscriptions-reconcile"
	ScheduleReferralsSettle = "subscriptions-referrals-settle"
	// CronExpirySweep is SUB-15: every 15 minutes.
	CronExpirySweep = "*/15 * * * *"
	// CronReconcile is SUB-14: every 6 hours.
	CronReconcile = "0 */6 * * *"
	// CronReferralsSettle is SUB-33: hourly.
	CronReferralsSettle = "5 * * * *"
)
