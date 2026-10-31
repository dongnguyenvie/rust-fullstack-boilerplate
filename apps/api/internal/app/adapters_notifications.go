package app

import (
	"context"

	"api/module/admin"
	adminport "api/module/admin/port"
)

// notificationsLate holds the reads of the modules built in the same list as notifications (admin
// takes its options in the list): bind sets them once every module is built, and every call
// happens after startup. Each read of another module's data is a batch call to that module's port (ENG-567).
type notificationsLate struct {
	admins adminport.NotificationsReads
}

// bind takes the staff account reads from the admin module of the list.
func (l *notificationsLate) bind(ms []Module) {
	for _, m := range ms {
		if a, ok := m.(*admin.Module); ok {
			l.admins = a.NotificationsReads()
		}
	}
}

// notificationsAdmins gives notifications the staff account reads (a test send, MKT-13).
type notificationsAdmins struct{ late *notificationsLate }

func (a notificationsAdmins) AdminEmail(ctx context.Context, adminID string) (string, bool, error) {
	return a.late.admins.AdminEmail(ctx, adminID)
}
