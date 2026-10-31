package profiles

import (
	"api/module/profiles/biz"
	"api/module/profiles/port"
)

// DiscoveryReads are the profile reads of the discovery module: the viewer's settings and the
// candidates' filters and profiles (DIS-4, DIS-91, DIS-122, DIS-131).
func (m *Module) DiscoveryReads() *port.DiscoveryReads {
	// biz.Store is the profiles storage, which also answers these reads (storage/discovery_reads.go).
	s, ok := m.svc.Store.(biz.DiscoveryReadStore)
	if !ok {
		panic("profiles: DiscoveryReads needs the GORM store")
	}
	return port.NewDiscoveryReads(biz.NewDiscoveryReads(s))
}
