package subscriptions

import "api/module/subscriptions/biz"

// DiscoveryReads are the plan reads of the discovery module for a whole candidate set (DIS-91,
// DIS-114).
func (m *Module) DiscoveryReads() *biz.DiscoveryReads { return biz.NewDiscoveryReads(m.store, m.deps) }
