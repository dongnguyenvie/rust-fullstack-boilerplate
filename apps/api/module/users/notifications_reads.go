package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// NotificationsReads are the member reads of the notifications module (NTF-7, MKT-8..10, MKT-18).
func (m *Module) NotificationsReads() port.NotificationsReads {
	return biz.NewNotificationsReads(m.store, m.deps)
}
