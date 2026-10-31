package subscriptions

import (
	"context"

	"api/module/subscriptions/biz"
)

// Export is subscriptions.json of the member's data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) (biz.Export, error) {
	return biz.NewBuildExport(m.store).Run(ctx, userID)
}
