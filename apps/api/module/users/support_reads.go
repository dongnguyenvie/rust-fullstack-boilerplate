package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// SupportReads are the member reads of the support module (APP-20).
func (m *Module) SupportReads() port.SupportReads { return biz.NewSupportReads(m.store, m.deps) }
