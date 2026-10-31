package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// MatchesReads are the active and demo member reads (ADM-40).
func (m *Module) MatchesReads() port.MatchesReads { return biz.NewMatchesReads(m.store, m.deps) }
