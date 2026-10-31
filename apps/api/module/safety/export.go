package safety

import (
	"context"

	"api/module/safety/biz"
	"api/module/safety/storage"
)

// Export is the blocks and reports the member made, for the data export (ACC-141); empty without
// a database.
func (m *Module) Export(ctx context.Context, userID string) (biz.Export, error) {
	st, ok := m.svc.Store.(*storage.Store)
	if !ok {
		return biz.Export{Blocks: []biz.ExportBlock{}, Reports: []biz.ExportReport{}}, nil
	}
	return st.Export(ctx, userID)
}
