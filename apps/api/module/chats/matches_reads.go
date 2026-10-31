package chats

import (
	"api/module/chats/port"
	"api/module/chats/storage"
)

// MatchesReads are the conversation reads of the matches module (MAT-61, MAT-62).
func (m *Module) MatchesReads() *port.MatchesReads {
	return port.NewMatchesReads(storage.New(m.d.DB))
}
