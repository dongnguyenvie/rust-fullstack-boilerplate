package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// ProfilesReads are the member reads of the profiles module (PRO-1, PRO-52).
func (m *Module) ProfilesReads() port.ProfilesReads { return biz.NewProfilesReads(m.store, m.deps) }
