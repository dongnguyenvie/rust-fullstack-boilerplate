package port

import (
	"context"
	"time"
)

// AdminUserDetail is the admin console's member page (ADM-8..19). The users module fills
// account, profile basics, discovery interestedIn / paused and sessions; the sections other
// modules own are filled by their AdminUserSection (profiles, photos, subscriptions, swipes,
// matches, chats, safety, moderation, admin audit).
type AdminUserDetail struct {
	ID                string                 `json:"id"`
	Account           AdminAccountInfo       `json:"account"`
	Profile           AdminProfileInfo       `json:"profile"`
	Photos            []AdminPhotoInfo       `json:"photos"`
	Discovery         *AdminDiscoverySummary `json:"discovery"`
	Subscription      AdminSubscriptionInfo  `json:"subscription"`
	Counts            AdminActivityCounts    `json:"counts"`
	ReportsReceived   []AdminReportInfo      `json:"reportsReceived"`
	ReportsMade       []AdminReportInfo      `json:"reportsMade"`
	Flags             []AdminFlagInfo        `json:"flags"`
	Sanctions         []AdminSanction        `json:"sanctions" doc:"Warnings, suspensions, bans and restores, newest first"`
	OnBanList         bool                   `json:"onBanList" doc:"The member's email or sign-in subject is on the ban list"`
	ModerationHistory []AdminModerationEvent `json:"moderationHistory" doc:"Admin actions on this member, newest first (MOD-28)"`
	Sessions          []AdminSessionInfo     `json:"sessions" doc:"Active sessions; empty without user:read_private"`
}

// AdminSignInMethod is one identity; email masked without user:read_private.
type AdminSignInMethod struct {
	Provider  string    `json:"provider"`
	Email     *string   `json:"email"`
	CreatedAt time.Time `json:"createdAt"`
}

// AdminAccountInfo is the account section.
type AdminAccountInfo struct {
	Status         string              `json:"status"`
	SuspendedUntil *time.Time          `json:"suspendedUntil"`
	CreatedAt      time.Time           `json:"createdAt"`
	LastActiveAt   *time.Time          `json:"lastActiveAt"`
	DeletedAt      *time.Time          `json:"deletedAt"`
	PurgeAfter     *time.Time          `json:"purgeAfter"`
	Email          *string             `json:"email"`
	SignInMethods  []AdminSignInMethod `json:"signInMethods"`
}

// AdminProfileInfo is the profile section; birthday needs user:read_private.
type AdminProfileInfo struct {
	FirstName *string  `json:"firstName"`
	Age       *int     `json:"age"`
	Birthday  *string  `json:"birthday" format:"date"`
	Gender    *string  `json:"gender"`
	Locale    *string  `json:"locale"`
	Bio       *string  `json:"bio"`
	JobTitle  *string  `json:"jobTitle"`
	Interests []string `json:"interests"`
}

// AdminPhotoInfo is one photo with its newest screening (ADM-19).
type AdminPhotoInfo struct {
	ID               string     `json:"id"`
	Position         int        `json:"position"`
	ModerationStatus string     `json:"moderationStatus"`
	RejectionReason  *string    `json:"rejectionReason"`
	ModeratedAt      *time.Time `json:"moderatedAt"`
	ScreeningLabels  any        `json:"screeningLabels"`
	ScreeningStatus  *string    `json:"screeningStatus"`
	URL              *string    `json:"url" doc:"10-minute signed URL; null for a removed photo or when signing failed"`
	DeletedAt        *time.Time `json:"deletedAt"`
	CreatedAt        time.Time  `json:"createdAt"`
}

// AdminDiscoverySummary is the discovery settings.
type AdminDiscoverySummary struct {
	MaxDistanceKm int      `json:"maxDistanceKm"`
	AgeMin        int      `json:"ageMin"`
	AgeMax        int      `json:"ageMax"`
	InterestedIn  []string `json:"interestedIn"`
	Paused        bool     `json:"paused"`
}

// AdminSubscriptionInfo is the current tier.
type AdminSubscriptionInfo struct {
	Tier      string     `json:"tier"`
	ExpiresAt *time.Time `json:"expiresAt"`
	Status    *string    `json:"status"`
}

// AdminActivityCounts are activity totals.
type AdminActivityCounts struct {
	Swipes          int `json:"swipes"`
	Likes           int `json:"likes"`
	Matches         int `json:"matches"`
	MessagesSent    int `json:"messagesSent"`
	ReportsReceived int `json:"reportsReceived"`
	ReportsMade     int `json:"reportsMade"`
	BlocksMade      int `json:"blocksMade"`
	BlocksReceived  int `json:"blocksReceived"`
}

// AdminReportInfo is a report received or made.
type AdminReportInfo struct {
	ID             string     `json:"id"`
	OtherUserID    string     `json:"otherUserId"`
	OtherFirstName *string    `json:"otherFirstName"`
	Reasons        []string   `json:"reasons"`
	Status         string     `json:"status"`
	Resolution     *string    `json:"resolution"`
	CreatedAt      time.Time  `json:"createdAt"`
	ResolvedAt     *time.Time `json:"resolvedAt"`
}

// AdminFlagInfo is an automatic flag.
type AdminFlagInfo struct {
	ID         string     `json:"id"`
	Type       string     `json:"type"`
	Priority   string     `json:"priority"`
	Resolution *string    `json:"resolution"`
	CreatedAt  time.Time  `json:"createdAt"`
	ResolvedAt *time.Time `json:"resolvedAt"`
}

// AdminSanction is a moderation action (WARN, SUSPEND, BAN, RESTORE).
type AdminSanction struct {
	ID        string     `json:"id"`
	Type      string     `json:"type"`
	Reason    string     `json:"reason"`
	Note      string     `json:"note"`
	ExpiresAt *time.Time `json:"expiresAt"`
	ActorID   *string    `json:"actorId"`
	ReportID  *string    `json:"reportId"`
	CreatedAt time.Time  `json:"createdAt"`
}

// AdminModerationEvent is an audit event targeting the member (ADM-17).
type AdminModerationEvent struct {
	ID         string    `json:"id"`
	Action     string    `json:"action"`
	EntityType string    `json:"entityType"`
	EntityID   *string   `json:"entityId"`
	ActorID    *string   `json:"actorId"`
	ActorEmail *string   `json:"actorEmail"`
	Before     any       `json:"before"`
	After      any       `json:"after"`
	CreatedAt  time.Time `json:"createdAt"`
}

// AdminSessionInfo is one active session.
type AdminSessionInfo struct {
	ID         string    `json:"id"`
	DeviceName *string   `json:"deviceName"`
	Platform   string    `json:"platform"`
	AppVersion *string   `json:"appVersion"`
	IP         *string   `json:"ip"`
	LastUsedAt time.Time `json:"lastUsedAt"`
	CreatedAt  time.Time `json:"createdAt"`
}

// AdminUserSection fills the sections of the detail its module owns. Deleted is true for a
// deleted account (ADM-10: no content, only the moderation history).
type AdminUserSection interface {
	FillAdminUserDetail(ctx context.Context, userID string, canSeePrivate, deleted bool, d *AdminUserDetail) error
}

// AdminUserIndex answers the search filters and list marks other modules own (ADM-8, ADM-9).
type AdminUserIndex interface {
	// ReportedUserOf returns the reported member of a report id (search by report id).
	ReportedUserOf(ctx context.Context, reportID string) (string, bool, error)
	// PaidUserIDs are members with an active or grace entitlement; tier "" means any paid tier.
	PaidUserIDs(ctx context.Context, tier string) ([]string, error)
	// FlaggedUserIDs are members with an unresolved automatic flag.
	FlaggedUserIDs(ctx context.Context) ([]string, error)
	// OpenReportedUserIDs are members with an open report against them.
	OpenReportedUserIDs(ctx context.Context) ([]string, error)
}
