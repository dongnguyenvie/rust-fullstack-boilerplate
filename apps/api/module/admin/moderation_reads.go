package admin

import (
	"api/module/admin/biz"
	"api/module/admin/port"
)

var _ port.ModerationReads = (*biz.ModerationReads)(nil)

// ModerationReads are the staff-account reads of the moderation module (the moderator's email
// on claims, ban entries and appeals).
func (m *Module) ModerationReads() port.ModerationReads { return biz.NewModerationReads(m.store) }
