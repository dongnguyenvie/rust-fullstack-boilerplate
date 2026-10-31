package realtime

import (
	"context"
	"encoding/json"

	"api/component/pubsub"
	componentrealtime "api/component/realtime"
)

// Topics that end a member's sockets with 4001 (ENG-37, D6). The strings are the contract of the
// publishing modules (auth, users, moderation); this module reads only their `userId`.
const (
	topicSignedOut           = "auth.signedOut"
	topicSignedOutEverywhere = "auth.signedOutEverywhere"
	topicUserDeleted         = "users.deleted"
	topicActionTaken         = "moderation.actionTaken"

	// Moderation action types that end a session.
	actionSuspend = "SUSPEND"
	actionBan     = "BAN"
)

const sessionEndedReason = "session ended"

// listen closes the sockets of a member whose session ended: sign-out (a device or everywhere),
// account deletion, ban and suspension. Each pubsub delivery reaches every process, and each hub
// closes its own sockets. Single-device sign-outs close all of the member's sockets too: the other
// devices refresh their token and reconnect, and the per-ping token check (SetRecheck) closes a
// revoked session even if an event was missed.
func (m *Module) listen(ctx context.Context) {
	if m.closer == nil {
		return
	}
	for _, topic := range []string{topicSignedOut, topicSignedOutEverywhere, topicUserDeleted, topicActionTaken} {
		sub, err := m.d.PubSub.Subscribe(ctx, topic)
		if err != nil {
			m.d.Log.Error("realtime: subscribe failed", "topic", topic, "err", err)
			continue
		}
		go m.consume(ctx, topic, sub)
	}
}

func (m *Module) consume(ctx context.Context, topic string, sub pubsub.Subscription) {
	for msg := range sub.C() {
		var e struct {
			UserID string `json:"userId"`
			Type   string `json:"type"`
		}
		if json.Unmarshal(msg.Payload, &e) != nil || e.UserID == "" {
			continue
		}
		if topic == topicActionTaken && e.Type != actionSuspend && e.Type != actionBan {
			continue
		}
		if err := m.closer.CloseUser(ctx, e.UserID, componentrealtime.CodeSessionEnded, sessionEndedReason); err != nil {
			m.d.Log.Warn("realtime: close sockets failed", "user", e.UserID, "err", err)
		}
	}
}
