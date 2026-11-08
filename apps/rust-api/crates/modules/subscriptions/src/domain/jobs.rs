//! Job names of the subscriptions module (`<module>.<job-kebab>`, ENG-102) and their schedules
//! (Go `model/jobs.go`).

/// `subscriptions.expiry-sweep`: scheduled (`*/15 * * * *`, UTC, SUB-15), no payload.
pub const EXPIRY_SWEEP: &str = "subscriptions.expiry-sweep";

/// `subscriptions.reconcile`: scheduled (`0 */6 * * *`, UTC, SUB-14), no payload.
pub const RECONCILE: &str = "subscriptions.reconcile";

/// The schedule names, as Go names them.
pub const SCHEDULE_EXPIRY_SWEEP: &str = "subscriptions-expiry-sweep";
pub const SCHEDULE_RECONCILE: &str = "subscriptions-reconcile";

/// The crons.
pub const CRON_EXPIRY_SWEEP: &str = "*/15 * * * *";
pub const CRON_RECONCILE: &str = "0 */6 * * *";
