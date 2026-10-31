package photos

import (
	"context"

	"api/module/photos/biz"
)

// Export is the photos part of the member's data export (ACC-141): photos.json rows, the
// originals and the profile video's metadata.
func (m *Module) Export(ctx context.Context, userID string) (biz.Export, error) {
	return m.handler.Svc.Export(ctx, userID)
}
