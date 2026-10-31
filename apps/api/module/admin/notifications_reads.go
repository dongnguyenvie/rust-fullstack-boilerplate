package admin

import (
	"api/module/admin/biz"
	"api/module/admin/port"
)

// NotificationsReads are the staff account reads of the notifications module (MKT-13).
func (m *Module) NotificationsReads() port.NotificationsReads {
	return biz.NewNotificationsReads(m.store)
}
