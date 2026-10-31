// Package model holds the entities, limits and errors of the notifications module.
package model

import (
	"net/http"
	"time"

	"api/common/apperror"
	"api/internal/enum"
)

// Limits (notifications.md).
const (
	// MessageCollapseWindow: NTF-3, message pushes in one conversation inside it collapse into one.
	MessageCollapseWindow = 60 * time.Second
	// SuperLikePerDay: NTF-4, super like pushes per receiver per day.
	SuperLikePerDay = 10
	// SuperLikePairTTL: NTF-4, one super like push per sender-receiver pair, remembered this long.
	SuperLikePairTTL = 365 * 24 * time.Hour
	// TokenStaleDays: NTF-10, tokens not seen for this long are purged.
	TokenStaleDays = 90
	// ReceiptsDelay: Expo receipts are ready after about 15 minutes; checked once.
	ReceiptsDelay = 15 * time.Minute
	// PreviewMax is the safety cap of a message preview.
	PreviewMax = 80
	// MatchExpiryReminderLead: MAT-65, match_expiring goes out this long before the expiry.
	MatchExpiryReminderLead = 3 * time.Hour
)

// Marketing limits (MKT-*).
const (
	FrequencyCapDays     = 7
	MaxScheduleAheadDays = 30
	SendsPerSecond       = 10
	DispatchBatch        = 500
	NoPhotosAfterHours   = 24
	MinPhotos            = 2
	DefaultPageSize      = 25
	MaxPageSize          = 100
)

// Audit vocabulary of this module.
const (
	AuditEntityCampaign         = "Campaign"
	AuditActionCampaignCreate   = "campaign.create"
	AuditActionCampaignUpdate   = "campaign.update"
	AuditActionCampaignTest     = "campaign.test_send"
	AuditActionCampaignSchedule = "campaign.schedule"
	AuditActionCampaignCancel   = "campaign.cancel"
)

// Delivery statuses of a campaign delivery.
const (
	DeliveryQueued  = "QUEUED"
	DeliverySent    = "SENT"
	DeliverySkipped = "SKIPPED"
	DeliveryFailed  = "FAILED"
)

// PushToken is one Expo token of one device of one member (table push_tokens).
type PushToken struct {
	ID         string `gorm:"primaryKey"`
	UserID     string
	DeviceID   string
	Token      string
	Platform   enum.DevicePlatform
	Locale     string
	CreatedAt  time.Time
	LastSeenAt time.Time
	DisabledAt *time.Time
}

// TableName is the table of the entity.
func (PushToken) TableName() string { return "push_tokens" }

// Preferences are the per-type toggles of a member (table notification_preferences, NTF-13).
type Preferences struct {
	UserID         string `gorm:"primaryKey"`
	NewMatch       bool
	NewMessage     bool
	SuperLike      bool
	AccountUpdates bool
	UpdatedAt      time.Time
	CreatedAt      time.Time
}

// TableName is the table of the entity.
func (Preferences) TableName() string { return "notification_preferences" }

// DefaultPreferences are the toggles of a member who never changed them.
func DefaultPreferences(userID string) Preferences {
	return Preferences{UserID: userID, NewMatch: true, NewMessage: true, SuperLike: true, AccountUpdates: true}
}

// Enabled reports whether the toggle that governs a notification type is on.
func (p Preferences) Enabled(t enum.NotificationType) bool {
	switch t {
	case enum.NotificationTypeNewMatch, enum.NotificationTypeMatchExpiring:
		return p.NewMatch
	case enum.NotificationTypeNewMessage, enum.NotificationTypeIncomingCall, enum.NotificationTypeMissedCall:
		return p.NewMessage
	case enum.NotificationTypeSuperLike:
		return p.SuperLike
	case enum.NotificationTypeVerificationDecided:
		return p.AccountUpdates
	}
	return true
}

// Consent is the current marketing email consent of a member (table marketing_consents).
type Consent struct {
	UserID    string `gorm:"primaryKey"`
	OptIn     bool
	Source    enum.MarketingConsentSource
	ChangedAt time.Time
	CreatedAt time.Time
}

// TableName is the table of the entity.
func (Consent) TableName() string { return "marketing_consents" }

// ConsentEvent is one change of consent (table marketing_consent_events), append only.
type ConsentEvent struct {
	ID        string `gorm:"primaryKey"`
	UserID    string
	OptIn     bool
	Source    enum.MarketingConsentSource
	IP        *string `gorm:"column:ip"`
	UserAgent *string
	CreatedAt time.Time
}

// TableName is the table of the entity.
func (ConsentEvent) TableName() string { return "marketing_consent_events" }

// Suppression is an address that must not get marketing mail; keyed by the hash of the address.
type Suppression struct {
	EmailHash string `gorm:"primaryKey"`
	Reason    enum.MarketingConsentSource
	CreatedAt time.Time
}

// TableName is the table of the entity.
func (Suppression) TableName() string { return "email_suppressions" }

// Campaign is a marketing campaign (table campaigns).
type Campaign struct {
	ID             string `gorm:"primaryKey"`
	Name           string
	Segment        enum.CampaignSegment
	Status         enum.CampaignStatus
	SubjectEn      string
	SubjectVi      string
	PreviewEn      string
	PreviewVi      string
	BodyEn         string
	BodyVi         string
	CtaLabelEn     *string
	CtaLabelVi     *string
	CtaURL         *string `gorm:"column:cta_url"`
	ScheduledAt    *time.Time
	StartedAt      *time.Time
	FinishedAt     *time.Time
	DispatchJobID  *string `gorm:"column:dispatch_job_id"`
	RecipientCount int
	CreatedByID    *string `gorm:"column:created_by_id"`
	CreatedAt      time.Time
	UpdatedAt      time.Time
}

// TableName is the table of the entity.
func (Campaign) TableName() string { return "campaigns" }

// CampaignStats are the counts of a campaign's deliveries (MKT-18).
type CampaignStats struct {
	Recipients int `json:"recipients"`
	Queued     int `json:"queued"`
	Sent       int `json:"sent"`
	Skipped    int `json:"skipped"`
	Failed     int `json:"failed"`
	Opened     int `json:"opened"`
}

// Delivery is one email of a campaign to one member (table campaign_deliveries).
type Delivery struct {
	ID         string `gorm:"primaryKey"`
	CampaignID string
	UserID     string
	Locale     string
	Status     string
	MessageID  *string
	SentAt     *time.Time
	OpenedAt   *time.Time
	CreatedAt  time.Time
}

// TableName is the table of the entity.
func (Delivery) TableName() string { return "campaign_deliveries" }

// Recipient is a member a campaign is addressed to.
type Recipient struct {
	ID     string
	Locale string
}

// MailUser is what a marketing send needs to know about a member right now.
type MailUser struct {
	ID        string
	Email     string
	FirstName *string
	Locale    string
	Status    string
	DeletedAt *time.Time
	IsActive  bool
	IsDemo    bool
}

// ProviderEvent is a mail provider event (MKT-17), already mapped to our shape.
type ProviderEvent struct {
	Type      string `json:"type"` // bounce, complaint or open
	Email     string `json:"email,omitempty"`
	MessageID string `json:"messageId,omitempty"`
}

// Errors of the module.
var (
	ErrInvalidPushToken        = apperror.New(http.StatusBadRequest, apperror.CodeInvalidPushToken, "")
	ErrCampaignNotFound        = apperror.New(http.StatusBadRequest, apperror.CodeCampaignNotFound, "")
	ErrCampaignNotEditable     = apperror.New(http.StatusBadRequest, apperror.CodeCampaignNotEditable, "")
	ErrInvalidSchedule         = apperror.New(http.StatusBadRequest, apperror.CodeInvalidSchedule, "")
	ErrInvalidUnsubscribeToken = apperror.New(http.StatusBadRequest, apperror.CodeInvalidUnsubscribeToken, "")
	ErrNoTestRecipient         = apperror.New(http.StatusBadRequest, apperror.CodeNoTestRecipient, "")
)
