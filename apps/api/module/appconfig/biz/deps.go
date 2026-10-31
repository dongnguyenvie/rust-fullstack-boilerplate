// Package biz is the appconfig module's use cases, one file each: the public status and gate
// (APP-21..28), the settings the admin edits, and the versioned legal documents (APP-7..11,
// ACC-25..27).
package biz

import (
	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/module/appconfig/model"
)

// Store is the appconfig storage: every use case's store (storage.Store implements it).
type Store interface {
	UpdateAppConfigStore
	LegalDocumentStore
	LegalVersionsStore
	PublishLegalStore
	// gen:store
}

// Deps are the components the use cases share.
type Deps struct {
	Clock    clock.Clock
	Audit    audit.Writer
	Snapshot cache.Typed[model.Snapshot]
	Versions cache.Typed[[]Version]
}
