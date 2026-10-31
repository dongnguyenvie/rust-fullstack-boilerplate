package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// MatchesReads are the member reads of the matches module (MAT-25, ADM-40).
func (m *Module) MatchesReads() port.MatchesReads { return biz.NewMatchesReads(m.store, m.deps) }
