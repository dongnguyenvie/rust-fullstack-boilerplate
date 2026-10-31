package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// SafetyReads are the member reads of the safety module (SAF-1, SAF-13, SAF-49).
func (m *Module) SafetyReads() port.SafetyReads { return biz.NewSafetyReads(m.store, m.deps) }
