package photos

import (
	"api/module/photos/biz"
	"api/module/photos/port"
)

// DiscoveryReads are the photo reads of the discovery module: approved counts and main photos of a
// candidate set (DIS-2, DIS-122, PRO-131).
func (m *Module) DiscoveryReads() *port.DiscoveryReads {
	return port.NewDiscoveryReads(biz.NewDiscoveryReads(m.store))
}
