package profiles

import (
	"context"

	"api/module/profiles/biz"
	"api/module/profiles/storage"
)

// Export is the profile part of the member's data export (ACC-141); empty without a database.
func (m *Module) Export(ctx context.Context, userID string) (biz.Export, error) {
	st, ok := m.svc.Store.(*storage.Store)
	if !ok {
		return biz.Export{Prompts: []biz.ExportPrompt{}, ConnectedAccounts: []biz.ExportConnected{}}, nil
	}
	return st.Export(ctx, userID)
}
