package users

import (
	"api/module/users/biz"
	"api/module/users/port"
)

// ChatsReads are the member reads of the chats module (CHA-28, CHA-52, CHA-105, ADM-40).
func (m *Module) ChatsReads() port.ChatsReads { return biz.NewChatsReads(m.store, m.deps) }
