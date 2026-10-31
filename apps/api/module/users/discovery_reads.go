package users

import (
	"api/module/users/port"
	"api/module/users/storage"
)

// DiscoveryReads are the member reads of the discovery module: the viewer, the candidate scan of
// a deck rung, the Top Picks viewers (DIS-1..5, DIS-120..123).
func (m *Module) DiscoveryReads() *port.DiscoveryReads {
	// The service holds the store behind biz.Store; storage.Store also answers these reads
	// (asserted in storage/discovery_reads.go).
	s, ok := m.svc.Store.(*storage.Store)
	if !ok {
		panic("users: DiscoveryReads needs the GORM store")
	}
	return port.NewDiscoveryReads(s)
}
