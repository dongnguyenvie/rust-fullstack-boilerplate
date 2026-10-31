package matches

import (
	"api/module/matches/biz"
	"api/module/matches/port"
)

// ChatsReads are the match reads of the chats module (CHA-24..29, SAF-34).
func (m *Module) ChatsReads() port.ChatsReads { return biz.NewChatsReads(m.store, m.deps) }
