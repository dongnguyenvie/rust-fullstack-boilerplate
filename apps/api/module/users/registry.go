package users

// DataFate is what the account purge (ACC-61, ENG-129) does to one table. Tables hold member ids
// as bare uuid columns (no cross-module foreign keys), so this list is the one place that says a
// table is covered; `pnpm --filter api check:user-data` fails when a table with a member-id column
// is missing here or a listed table is not in migrations/.
//
//   - Purge: the module (module/<name>) that deletes the member's rows, in the users purge job
//     (users) or in its users.purged listener.
//   - Keep: the rows outlive the purge on purpose; the reason says why.
//   - None: the table holds no member data.
type DataFate struct {
	Table string
	Purge string
	Keep  string
	None  bool
}

// Registry is the member-data registry.
var Registry = []DataFate{
	// users, auth: the users purge job (biz/purge.go) and the data export cleanup.
	{Table: "users", Keep: "Anonymised tombstone so reports, bans and audit rows keep their reference (ACC-61)."},
	{Table: "identities", Purge: "users"},
	{Table: "sessions", Purge: "users"},
	{Table: "consents", Purge: "users"},
	{Table: "underage_blocks", Keep: "Hash of an identity that failed the age check; blocks it for 365 days (ACC-74)."},
	{Table: "data_exports", Purge: "users"},
	{Table: "passports", Purge: "users"},
	{Table: "passport_recents", Purge: "users"},

	// files, photos: the storage objects and rows, on users.purged.
	{Table: "files", Purge: "files"},
	{Table: "photos", Purge: "photos"},
	{Table: "profile_videos", Purge: "photos"},

	// profiles
	{Table: "profiles", Purge: "profiles"},
	{Table: "discovery_preferences", Purge: "profiles"},
	{Table: "profile_prompts", Purge: "profiles"},
	{Table: "connected_accounts", Purge: "profiles"},

	// discovery, swipes, matches, chats
	{Table: "boosts", Purge: "discovery"},
	{Table: "top_picks", Purge: "discovery"},
	{Table: "swipes", Purge: "swipes"},
	{Table: "swipe_rewinds", Purge: "swipes"},
	{Table: "matches", Keep: "Ended, never deleted, so the pair never matches again (MAT-6)."},
	{Table: "conversations", Keep: "Closed on deletion and removed by the chat purge 180 days later (CHA-27)."},
	{Table: "conversation_members", Keep: "Goes with its conversation (CHA-27)."},
	{Table: "messages", Keep: "Goes with its conversation (CHA-27); report evidence until then (CHA-93)."},
	{Table: "call_sessions", Keep: "Goes with its conversation (CHA-27)."},

	// safety, moderation
	{Table: "blocks", Purge: "safety"},
	{Table: "reports", Keep: "Moderation record (SAF-12)."},
	{Table: "report_snapshots", Keep: "Evidence must survive the purge (SAF-12, SAF-34)."},
	{Table: "user_flags", Keep: "Moderation record (SAF-18)."},
	{Table: "offensive_send_confirmations", Purge: "safety"},
	{Table: "contact_blocks", Purge: "safety"},
	{Table: "contact_identity_hashes", Purge: "safety"},
	{Table: "contact_index_states", Purge: "safety"},
	{Table: "photo_reviews", Keep: "Moderation record; the hash blocks re-uploads (MOD-9)."},
	{Table: "moderation_actions", Keep: "Sanction history (moderation.md Actions)."},
	{Table: "ban_entries", Keep: "The ban list must outlive the account (ACC-70)."},
	{Table: "ban_appeals", Keep: "Kept like the action it appeals (MOD-80)."},
	{Table: "moderation_claims", None: true},
	{Table: "verification_requests", Purge: "moderation"},

	// notifications, marketing
	{Table: "push_tokens", Purge: "notifications"},
	{Table: "notification_preferences", Purge: "notifications"},
	{Table: "marketing_consents", Purge: "notifications"},
	{Table: "marketing_consent_events", Purge: "notifications"},
	{Table: "campaign_deliveries", Purge: "notifications"},
	{Table: "email_suppressions", Keep: "Hash of a bounced address; must outlive the purge (MKT-18)."},
	{Table: "campaigns", None: true},

	// subscriptions
	{Table: "store_transactions", Purge: "subscriptions"},
	{Table: "entitlements", Purge: "subscriptions"},
	{Table: "balance_ledger_entries", Purge: "subscriptions"},
	{Table: "store_notifications", None: true},
	{Table: "promo_codes", None: true},
	{Table: "promo_redemptions", Purge: "subscriptions"},
	{Table: "invite_codes", Purge: "subscriptions"},
	{Table: "referrals", Purge: "subscriptions"},

	// support
	{Table: "support_requests", Keep: "Support history, like anonymous submissions (APP-15)."},

	// admin, app-config: staff and product data, no member rows
	{Table: "admin_accounts", None: true},
	{Table: "admin_recovery_codes", None: true},
	{Table: "admin_sessions", None: true},
	{Table: "admin_audit_events", Keep: "Accountability log; before/after are redacted at write time (ADM-6)."},
	{Table: "daily_metrics", None: true},
	{Table: "app_configs", None: true},
	{Table: "legal_documents", None: true},

	// component/events: the outbox; payloads name members but no column is a member id, and
	// relayed rows are swept after 7 days (ENG-91).
	{Table: "outbox_events", None: true},
}
