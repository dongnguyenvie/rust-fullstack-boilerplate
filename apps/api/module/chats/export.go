package chats

import (
	"context"

	"api/module/chats/biz"
	"api/module/chats/storage"
)

// Export is the messages part of the member's data export (ACC-141); empty without a database.
func (m *Module) Export(ctx context.Context, userID string) ([]biz.ExportMessage, error) {
	if m.d.DB == nil {
		return []biz.ExportMessage{}, nil
	}
	return storage.New(m.d.DB).Export(ctx, userID)
}
