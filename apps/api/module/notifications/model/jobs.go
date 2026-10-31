package model

import (
	"time"

	"api/internal/enum"
)

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "notifications"

// Job names of the module.
const (
	JobPush             = "notifications.push"
	JobReceipts         = "notifications.receipts"
	JobPurgeTokens      = "notifications.purge-stale-tokens"
	JobCampaignDispatch = "marketing.dispatch"
	JobCampaignSend     = "marketing.send"
)

// ScheduleStalePurge names the daily purge of stale tokens and CronPurgeStale is its spec.
const (
	ScheduleStalePurge = "notifications-purge-stale-tokens"
	CronPurgeStale     = "30 3 * * *"
)

// SendAttempts is the retry budget of a marketing send job; the last attempt marks the delivery FAILED.
const SendAttempts = 5

// PushJob is the payload of JobPush: one queued notification. Whether it is still wanted is
// decided when it runs.
type PushJob struct {
	Type                  enum.NotificationType `json:"type"`
	RecipientID           string                `json:"recipientId"`
	ActorID               string                `json:"actorId"`
	MatchID               string                `json:"matchId,omitempty"`
	ConversationID        string                `json:"conversationId,omitempty"`
	CallID                string                `json:"callId,omitempty"`
	VerificationRequestID string                `json:"verificationRequestId,omitempty"`
	Text                  string                `json:"text,omitempty"`
	// ExpiresAtMs is the match expiry a match_expiring reminder was queued for (epoch ms).
	ExpiresAtMs int64 `json:"expiresAt,omitempty"`
}

// ReceiptsJob is the payload of JobReceipts: the Expo tickets to check.
type ReceiptsJob struct {
	Tickets []TicketRef `json:"tickets"`
}

// TicketRef is one accepted push: the Expo ticket and the token it went to.
type TicketRef struct {
	ID    string `json:"id"`
	Token string `json:"token"`
}

// DispatchJob is the payload of JobCampaignDispatch.
type DispatchJob struct {
	CampaignID string `json:"campaignId"`
}

// SendJob is the payload of JobCampaignSend.
type SendJob struct {
	DeliveryID string `json:"deliveryId"`
}

// PushContext is what a delivery needs once the quiet rules passed.
type PushContext struct {
	RecipientLocale string
	// ActorName is the first name shown; empty for a super like (DIS-42) and a verification result.
	ActorName string
	// Approved is the outcome of a verification_decided push.
	Approved bool
}

// ScheduleSendDelay is how long after the dispatch the n-th send of a campaign is due: the sends
// are spread through the queue, SendsPerSecond apart (MKT-12), so any number of workers keeps the rate.
func ScheduleSendDelay(n int) time.Duration {
	return time.Duration(n) * time.Second / SendsPerSecond
}
