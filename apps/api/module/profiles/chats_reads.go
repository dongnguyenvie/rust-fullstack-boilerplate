package profiles

import "api/module/profiles/port"

// ChatsReads are the profile reads of the chats module (the icebreakers, CHA-51..53).
func (m *Module) ChatsReads() port.ChatsReads { return m.svc }
