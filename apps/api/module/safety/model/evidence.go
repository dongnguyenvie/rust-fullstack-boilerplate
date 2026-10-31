package model

import "time"

// The documents stored in report_snapshots (SAF-34): what one filing keeps, as JSON.

// EvidenceObject is an object kept as evidence: the evidence copy when Copied, else the original.
type EvidenceObject struct {
	Key    string `json:"key"`
	Bucket string `json:"bucket"`
	Copied bool   `json:"copied"`
}

// ProfileText is the text of a profile as evidence.
type ProfileText struct {
	FirstName *string `json:"firstName"`
	Bio       *string `json:"bio"`
	JobTitle  *string `json:"jobTitle"`
	Company   *string `json:"company"`
	School    *string `json:"school"`
}

// ProfileSnapshotPhoto is a photo of the profile snapshot.
type ProfileSnapshotPhoto struct {
	EvidenceObject
	PhotoID          string `json:"photoId"`
	Position         int    `json:"position"`
	ModerationStatus string `json:"moderationStatus"`
}

// ProfileSnapshot is the profile text and photos at filing time.
type ProfileSnapshot struct {
	ProfileText
	Photos []ProfileSnapshotPhoto `json:"photos"`
}

// ChatSnapshotMessage is a message of the chat snapshot.
type ChatSnapshotMessage struct {
	ID              string          `json:"id"`
	SenderID        string          `json:"senderId"`
	Kind            string          `json:"kind"`
	Text            *string         `json:"text"`
	CreatedAt       time.Time       `json:"createdAt"`
	PhotoStatus     *string         `json:"photoStatus"`
	Photo           *EvidenceObject `json:"photo"`
	GifURL          *string         `json:"gifUrl"`
	Voice           *EvidenceObject `json:"voice"`
	VoiceDurationMs *int            `json:"voiceDurationMs"`
	UnsentAt        *time.Time      `json:"unsentAt"`
}

// ChatSnapshot is the last messages of a conversation (SAF-12).
type ChatSnapshot struct {
	ConversationID string                `json:"conversationId"`
	Purged         bool                  `json:"purged"`
	Messages       []ChatSnapshotMessage `json:"messages"`
}
