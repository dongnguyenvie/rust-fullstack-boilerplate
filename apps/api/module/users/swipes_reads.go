package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// SwipesReads are the member reads of the swipes module (DIS-1, DIS-26, SUB-40, ADM-40).
func (m *Module) SwipesReads() port.SwipesReads { return biz.NewSwipesReads(m.store, m.deps) }
