package photos

import (
	"api/module/photos/biz"
	"api/module/photos/port"
)

// NotificationsReads are the photo reads of the notifications module (MKT-8, the NO_PHOTOS segment).
func (m *Module) NotificationsReads() *port.NotificationsReads {
	// biz.Store is the photos storage, which also answers these reads (storage/notifications_reads.go).
	s, ok := m.handler.Svc.Store.(biz.NotificationsReadStore)
	if !ok {
		panic("photos: NotificationsReads needs the GORM store")
	}
	return port.NewNotificationsReads(biz.NewNotificationsReads(s))
}
