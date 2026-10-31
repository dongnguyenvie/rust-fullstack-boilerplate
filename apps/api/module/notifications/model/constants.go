package model

import "time"

// Limits (notifications.md).
const (
	// MessageCollapseWindow: NTF-3, message pushes in one conversation inside it collapse into one.
	MessageCollapseWindow = 60 * time.Second
	// TokenStaleDays: NTF-10, tokens not seen for this long are purged.
	TokenStaleDays = 90
	// ReceiptsDelay: Expo receipts are ready after about 15 minutes; checked once.
	ReceiptsDelay = 15 * time.Minute
	// PreviewMax is the safety cap of a message preview.
	PreviewMax = 80
)

// Marketing limits (MKT-*).
const (
	FrequencyCapDays     = 7
	MaxScheduleAheadDays = 30
	SendsPerSecond       = 10
	DispatchBatch        = 500
	UnfinishedAfterHours = 24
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
