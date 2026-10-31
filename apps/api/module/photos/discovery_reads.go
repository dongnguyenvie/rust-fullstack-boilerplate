package photos

import (
	"api/module/photos/biz"
	"api/module/photos/port"
)

// DiscoveryReads are the photo reads of the discovery module: approved counts and main photos of a
// candidate set (DIS-2, DIS-122, PRO-131).
func (m *Module) DiscoveryReads() *port.DiscoveryReads {
	// biz.Store is the photos storage, which also answers these reads (storage/discovery_reads.go).
	s, ok := m.handler.Svc.Store.(biz.DiscoveryReadStore)
	if !ok {
		panic("photos: DiscoveryReads needs the GORM store")
	}
	return port.NewDiscoveryReads(biz.NewDiscoveryReads(s))
}
