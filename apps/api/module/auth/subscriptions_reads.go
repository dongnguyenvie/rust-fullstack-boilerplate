package auth

import (
	"api/module/auth/biz"
	authport "api/module/auth/port"
)

// SubscriptionsReads is the session read of the subscriptions module (SUB-35).
func (m *Module) SubscriptionsReads() authport.SubscriptionsReads {
	return biz.NewSubscriptionsReads(m.store)
}
