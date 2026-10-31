package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// AuthReads are the member reads and writes of the auth module (sign-in, the member token check).
func (m *Module) AuthReads() port.AuthReads {
	return biz.NewAuthReads(m.svc.Store.(biz.AuthReadsStore))
}
