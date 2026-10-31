package biz

import (
	"context"

	"api/component/audit"
)

// Meta is the client of an admin request, for the audit log.
type Meta struct{ IP, UserAgent string }

// record writes the audit row; it is best effort, the change is already committed.
func record(ctx context.Context, d Deps, actorID, action, entity, entityID string, before, after any, m Meta) {
	_ = d.Audit.Write(ctx, audit.Event{
		ActorID: actorID, Action: action, EntityType: entity, EntityID: entityID,
		BeforeState: before, AfterState: after, ActorIP: m.IP, UserAgent: m.UserAgent,
	})
}
