package moderation

import (
	"api/module/moderation/port"
)

// UsersReads are the flag and report reads of the users module's admin member search (ADM-8),
// answered by safety's reports and flags.
func (m *Module) UsersReads() port.UsersReads {
	return port.NewUsersReads(m.deps.Reports)
}
