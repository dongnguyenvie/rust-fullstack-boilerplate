package auth

import (
	"api/module/auth/biz"
	authport "api/module/auth/port"
)

// UsersReads are the identity, session and consent reads and writes the users module needs
// (account changes, export, deletion, admin).
func (m *Module) UsersReads() authport.UsersReads {
	return biz.NewUsersReads(m.store)
}
