package subscriptions

import (
	"api/module/subscriptions/biz"
	"api/module/subscriptions/port"
)

// UsersReads are the plan reads of the users module's admin member search (ADM-8).
func (m *Module) UsersReads() port.UsersReads { return biz.NewUsersReads(m.store, m.deps) }
