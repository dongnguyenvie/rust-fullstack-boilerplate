//! The auth module offers the subscriptions module a device read
//! (`AuthModule::subscriptions_reads`, Go `adapters_subscriptions.go`), but the subscriptions
//! module consumes none: Go's `subscriptions` declares no auth consumer (its only provider is the
//! users `Accounts`, `adapters/subscriptions_users.rs`). Nothing to adapt.
