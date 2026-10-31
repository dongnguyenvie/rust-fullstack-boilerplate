package matches

import (
	"api/module/matches/biz"
	"api/module/matches/port"
)

// SwipesReads are the match reads of the swipes module (SUB-40).
func (m *Module) SwipesReads() port.SwipesReads { return biz.NewSwipesReads(m.store, m.deps) }
