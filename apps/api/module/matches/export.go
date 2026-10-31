package matches

import (
	"context"

	"api/module/matches/biz"
)

// Export is the matches part of the member's data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) ([]biz.ExportMatch, error) {
	return m.store.Export(ctx, userID)
}
