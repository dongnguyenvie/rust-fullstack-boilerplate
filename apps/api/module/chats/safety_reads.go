package chats

import (
	"api/module/chats/biz"
	"api/module/chats/port"
)

// SafetyReads are the conversation reads of a safety report's evidence (SAF-34).
func (m *Module) SafetyReads() *port.SafetyReads {
	return port.NewSafetyReads(biz.NewSafetyReads(m.store, m.deps))
}
