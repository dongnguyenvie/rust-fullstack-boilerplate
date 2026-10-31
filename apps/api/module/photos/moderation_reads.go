package photos

import (
	"api/module/photos/biz"
	"api/module/photos/port"
)

var _ port.ModerationReads = (*biz.ModerationReads)(nil)

// ModerationReads are the photo and video reads and writes of the moderation module (screening,
// selfie verification).
func (m *Module) ModerationReads() port.ModerationReads {
	return biz.NewModerationReads(m.handler.Svc.Store.(biz.ModerationReadsStore))
}
