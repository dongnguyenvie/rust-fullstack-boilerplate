package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "subscriptions"

// Jobs of the housekeeping lane and their schedules.
const (
	JobExpirySweep = "subscriptions.expiry-sweep"
	JobReconcile   = "subscriptions.reconcile"
	// Schedule names (the job a schedule enqueues is the Job above).
	ScheduleExpirySweep = "subscriptions-expiry-sweep"
	ScheduleReconcile   = "subscriptions-reconcile"
	// CronExpirySweep is SUB-15: every 15 minutes.
	CronExpirySweep = "*/15 * * * *"
	// CronReconcile is SUB-14: every 6 hours.
	CronReconcile = "0 */6 * * *"
)
