package swipes

import (
	"context"

	"api/module/swipes/biz"
)

// Export is the swipes part of the member's data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) ([]biz.ExportSwipe, error) {
	return m.store.Export(ctx, userID)
}
