package biz

import (
	"context"

	"api/internal/enum"
	"api/module/moderation/model"
)

// OnChatPhoto queues the screening of a chat photo (MOD-11).
type OnChatPhoto struct{ screenings screenings }

// NewOnChatPhoto returns the listener.
func NewOnChatPhoto(store ScreeningsStore, d Deps) *OnChatPhoto {
	return &OnChatPhoto{screenings: screenings{store: store, d: d}}
}

// Run handles chats.photoPending.
func (u *OnChatPhoto) Run(ctx context.Context, e model.ChatPhotoPending) error {
	return u.screenings.open(ctx, media{Kind: enum.PhotoReviewKindChat, UserID: e.SenderID, Key: e.StorageKey, Bucket: e.Bucket, Message: e.MessageID}, enum.ModerationPriorityNormal)
}
