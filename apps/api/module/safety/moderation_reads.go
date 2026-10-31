package safety

import (
	"api/module/safety/biz"
	"api/module/safety/port"
)

var _ port.ModerationReads = (*biz.ModerationReads)(nil)

// ModerationReads are the report, evidence and flag reads and writes of the moderation module
// (its queues, sanctions and appeals).
func (m *Module) ModerationReads() port.ModerationReads { return biz.NewModerationReads(m.store) }
