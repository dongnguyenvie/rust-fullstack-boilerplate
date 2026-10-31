package users

import "api/module/users/port"

// DiscoveryReads are the member reads of the discovery module: the viewer, the candidate scan of
// a deck rung, the Top Picks viewers (DIS-1..5, DIS-120..123).
func (m *Module) DiscoveryReads() *port.DiscoveryReads { return port.NewDiscoveryReads(m.store) }
