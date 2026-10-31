package profiles

import (
	"api/module/profiles/biz"
	"api/module/profiles/port"
)

var _ port.ModerationReads = (*biz.ModerationReads)(nil)

// ModerationReads are the profile reads and writes of the moderation module (the verified badge,
// CLEAR_CONTENT).
func (m *Module) ModerationReads() port.ModerationReads {
	return biz.NewModerationReads(m.svc.Store.(biz.ModerationReadsStore))
}
