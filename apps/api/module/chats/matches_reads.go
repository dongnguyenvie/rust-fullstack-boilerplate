package chats

import "api/module/chats/port"

// MatchesReads are the conversation reads of the matches module (MAT-61, MAT-62).
func (m *Module) MatchesReads() *port.MatchesReads { return port.NewMatchesReads(m.store) }
