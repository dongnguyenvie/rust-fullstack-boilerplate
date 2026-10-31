package photos

import (
	"api/module/photos/biz"
	"api/module/photos/port"
)

// NotificationsReads are the photo reads of the notifications module (MKT-8, the NO_PHOTOS segment).
func (m *Module) NotificationsReads() *port.NotificationsReads {
	return port.NewNotificationsReads(biz.NewNotificationsReads(m.store))
}
