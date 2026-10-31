package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// SubscriptionsReads are the member reads of the subscriptions module (SUB-32..35, ADM-40).
func (m *Module) SubscriptionsReads() port.SubscriptionsReads {
	return biz.NewSubscriptionsReads(m.store, m.deps)
}
