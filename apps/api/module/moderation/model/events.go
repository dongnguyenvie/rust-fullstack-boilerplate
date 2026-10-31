package model

import (
	"time"

	"api/internal/enum"
)

// Topics the module publishes (ENG-91); those it consumes are the publishers' port constants.
const (
	TopicPhotoDecided          = "moderation.photoDecided"
	TopicActionTaken           = "moderation.actionTaken"
	TopicVerificationSubmitted = "moderation.verificationSubmitted"
	TopicVerificationDecided   = "moderation.verificationDecided"
)

// PhotoDecided is the payload of TopicPhotoDecided.
type PhotoDecided struct {
	ReviewID  string                 `json:"reviewId"`
	Kind      enum.PhotoReviewKind   `json:"kind"`
	UserID    string                 `json:"userId"`
	PhotoID   *string                `json:"photoId"`
	MessageID *string                `json:"messageId"`
	VideoID   *string                `json:"videoId"`
	Status    enum.PhotoReviewStatus `json:"status"`
	Automatic bool                   `json:"automatic"`
}

// ActionTaken is the payload of TopicActionTaken.
type ActionTaken struct {
	ActionID  string                    `json:"actionId"`
	UserID    string                    `json:"userId"`
	Type      enum.ModerationActionType `json:"type"`
	Reason    string                    `json:"reason"`
	ExpiresAt *time.Time                `json:"expiresAt"`
}

// VerificationSubmitted is the payload of TopicVerificationSubmitted.
type VerificationSubmitted struct {
	RequestID string `json:"requestId"`
}

// VerificationDecided is the payload of TopicVerificationDecided (NTF-27).
type VerificationDecided struct {
	RequestID string `json:"requestId"`
	UserID    string `json:"userId"`
	Approved  bool   `json:"approved"`
}

// ChatPhotoPending is the payload of chats.photoPending (chats, HF-3.3).
type ChatPhotoPending struct {
	MessageID  string `json:"messageId"`
	SenderID   string `json:"senderId"`
	StorageKey string `json:"storageKey"`
	Bucket     string `json:"bucket"`
}

// Reported is the payload of safety.reported.
type Reported struct {
	ReportID   string   `json:"reportId"`
	ReporterID string   `json:"reporterId"`
	ReportedID string   `json:"reportedId"`
	Reasons    []string `json:"reasons"`
}

// UserEvent is the payload of users.purged.
type UserEvent struct {
	UserID string `json:"userId"`
}
