package biz

import (
	"context"

	"api/module/chats/model"
)

// ExportMessage is one message of the export file (model.ExportMessage;
// internal/app/adapters_users.go names it here).
type ExportMessage = model.ExportMessage

// ExportStore is what the export needs from storage.
type ExportStore interface {
	// Export lists the messages the member sent that are neither deleted nor unsent, oldest
	// first; only a text message carries its text.
	Export(ctx context.Context, userID string) ([]ExportMessage, error)
}

// Export is the messages part of the member's data export (ACC-141).
type Export struct{ store ExportStore }

// NewExport returns the use case.
func NewExport(store ExportStore, _ Deps) *Export { return &Export{store: store} }

// Run lists the member's messages for messages.json.
func (u *Export) Run(ctx context.Context, userID string) ([]ExportMessage, error) {
	return u.store.Export(ctx, userID)
}
