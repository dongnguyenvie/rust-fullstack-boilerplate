package biz

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"api/common/ids"
	"api/component/queue"
	"api/internal/enum"
	"api/module/chats/model"
)

// CallsStore is what the shared call steps need from storage.
type CallsStore interface {
	ReaderStore
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// Call is a call by id, or nil.
	Call(ctx context.Context, id string) (*model.CallSession, error)
	// ActiveCallsOf returns the active calls where any of userIDs is caller or callee.
	ActiveCallsOf(ctx context.Context, userIDs []string) ([]model.CallSession, error)
	// FinishCall moves an active call to a final status; false when it was already final.
	FinishCall(ctx context.Context, id string, status enum.CallStatus, reason *enum.CallEndReason, endedAt time.Time) (bool, error)
	// Members returns the members of a conversation.
	Members(ctx context.Context, conversationID string) ([]model.Member, error)
	// CreateMessage inserts a message (here the call log, CHA-114); ErrDuplicate when it exists.
	CreateMessage(ctx context.Context, m model.Message, bump bool) error
}

// calls are the call steps the call use cases share (ENG-481): who is in a call, reachability,
// the provider join, the timeouts, the stale-call sweep and the one way a call becomes final.
type calls struct {
	store  CallsStore
	reader reader
	d      Deps
}

func newCalls(store CallsStore, d Deps) calls {
	return calls{store: store, reader: newReader(store, d), d: d}
}

// finalEvent is the event each final status is announced with.
var finalEvent = map[enum.CallStatus]enum.CallEventType{
	enum.CallStatusEnded:     enum.CallEventTypeEnded,
	enum.CallStatusDeclined:  enum.CallEventTypeDeclined,
	enum.CallStatusCancelled: enum.CallEventTypeCancelled,
	enum.CallStatusMissed:    enum.CallEventTypeMissed,
}

// finish moves an active call to a final status once (a conditional update, so a racing timeout
// or hang-up does nothing), then closes the room, writes the call log (CHA-114) and tells both
// members. chats.callMissed commits with a MISSED call (CHA-117).
func (k calls) finish(ctx context.Context, c model.CallSession, status enum.CallStatus, reason *enum.CallEndReason, endedAt time.Time) (model.CallSession, error) {
	var moved bool
	err := k.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if moved, err = k.store.FinishCall(ctx, c.ID, status, reason, endedAt); err != nil || !moved {
			return err
		}
		if status == enum.CallStatusMissed {
			return k.d.Events.Publish(ctx, model.TopicCallMissed, model.CallEvent{CallID: c.ID, ConversationID: c.ConversationID, CallerID: c.CallerID, CalleeID: c.CalleeID})
		}
		return nil
	})
	if err != nil {
		return c, err
	}
	current, err := k.store.Call(ctx, c.ID)
	if err != nil || current == nil {
		return c, err
	}
	if !moved {
		return *current, nil
	}
	k.d.Video.CloseRoom(ctx, c.Room)
	if err := k.addCallLog(ctx, *current, talkTime(*current, &endedAt)); err != nil {
		k.d.Log.ErrorContext(ctx, "chats: call log failed", "call", c.ID, "err", err)
	}
	k.announce(ctx, []string{c.CallerID, c.CalleeID}, finalEvent[status], c.ConversationID, current)
	return *current, nil
}

// endAll ends active calls with reason (CHA-103 LOCKED, CHA-115 UNAVAILABLE); it stops at the
// first failure.
func (k calls) endAll(ctx context.Context, active []model.CallSession, reason enum.CallEndReason) error {
	for _, c := range active {
		if _, err := k.finish(ctx, c, enum.CallStatusEnded, &reason, k.d.Clock.Now()); err != nil {
			return err
		}
	}
	return nil
}

// sweep is CHA-110, CHA-113: settles the members' calls that outlived their ring, their
// keep-alives or the time limit, in case a timeout job was lost. It runs when a member starts or
// reads a call.
func (k calls) sweep(ctx context.Context, userIDs []string) error {
	active, err := k.store.ActiveCallsOf(ctx, userIDs)
	if err != nil {
		return err
	}
	now := k.d.Clock.Now()
	for _, c := range active {
		switch {
		case c.Status == enum.CallStatusRinging && now.Sub(c.CreatedAt) > model.CallRing:
			_, err = k.finish(ctx, c, enum.CallStatusMissed, nil, now)
		case c.Status == enum.CallStatusOngoing:
			alive := c.CreatedAt
			if c.LastAliveAt != nil {
				alive = *c.LastAliveAt
			} else if c.AnsweredAt != nil {
				alive = *c.AnsweredAt
			}
			if now.Sub(alive) > model.CallStale {
				_, err = k.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonDropped), alive)
			} else if c.AnsweredAt != nil && now.Sub(*c.AnsweredAt) > model.CallMaxDuration {
				_, err = k.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonTimeLimit), now)
			}
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// participant is the call if the member is in it (as callee, or either when either), else
// NOT_FOUND.
func (k calls) participant(ctx context.Context, userID, callID string, either bool) (model.CallSession, error) {
	c, err := k.store.Call(ctx, callID)
	if err != nil {
		return model.CallSession{}, err
	}
	if c == nil || (c.CalleeID != userID && (!either || c.CallerID != userID)) {
		return model.CallSession{}, model.ErrNotFound
	}
	return *c, nil
}

// assertReachable is CHA-115: an unreachable pair ends the call and the caller gets NOT_FOUND.
func (k calls) assertReachable(ctx context.Context, c model.CallSession, userID string) error {
	if k.reader.canAccess(ctx, userID, c.ConversationID) {
		return nil
	}
	if _, err := k.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonUnavailable), k.d.Clock.Now()); err != nil {
		return err
	}
	return model.ErrNotFound
}

// withJoin is the call as userID sees it with a fresh provider token, named by their first name
// (CHA-105).
func (k calls) withJoin(ctx context.Context, c model.CallSession, userID string) (CallView, error) {
	members, err := k.d.Members.ChatMembers(ctx, []string{userID})
	if err != nil {
		return CallView{}, err
	}
	name := ""
	if m, ok := members[userID]; ok && m.FirstName != nil {
		name = *m.FirstName
	}
	join, err := k.d.Video.Join(ctx, c.Room, userID, name)
	if err != nil {
		return CallView{}, err
	}
	out := callOf(c, userID)
	out.Join = &join
	return out, nil
}

// scheduleTimeout queues the ring or time-limit check (chats.call-timeout); on failure the sweep
// on the next start or read settles the call instead.
func (k calls) scheduleTimeout(ctx context.Context, callID, kind string, delay time.Duration) {
	raw, _ := json.Marshal(model.CallTimeoutJob{CallID: callID, Kind: kind})
	if _, err := k.d.Jobs.EnqueueIn(ctx, delay, model.JobCallTimeout, raw, queue.WithID(model.JobCallTimeout+":"+kind+":"+callID)); err != nil {
		k.d.Log.WarnContext(ctx, "chats: scheduling a call timeout failed", "call", callID, "kind", kind, "err", err)
	}
}

// announce tells each member of a call what changed, with the call or the switches as that
// member sees them (CHA-118).
func (k calls) announce(ctx context.Context, userIDs []string, typ enum.CallEventType, conversationID string, call *model.CallSession) {
	for _, uid := range userIDs {
		ev := CallChange{Type: typ, ConversationID: conversationID}
		if call != nil && (call.CallerID == uid || call.CalleeID == uid) {
			ev.Call = ptr(callOf(*call, uid))
		}
		if typ == enum.CallEventTypeSettingsChanged {
			ev.VideoCalls = k.settings(ctx, uid, conversationID)
		}
		k.d.Announce.CallChanged(ctx, uid, ev)
	}
}

// settings is CHA-101 for one member, read again when SETTINGS_CHANGED is delivered.
func (k calls) settings(ctx context.Context, userID, conversationID string) *VideoCallSettings {
	members, err := k.store.Members(ctx, conversationID)
	if err != nil {
		return nil
	}
	me, other, ok := pair(members, userID)
	if !ok {
		return nil
	}
	return ptr(videoCallSettings(me, other))
}

// addCallLog is CHA-114: the log entry of a final call, sent by the caller. Idempotent on the call
// id; moves the conversation to the top and reaches both members.
func (k calls) addCallLog(ctx context.Context, c model.CallSession, durationS *int) error {
	m := model.Message{
		ID: ids.New(), ConversationID: c.ConversationID, SenderID: c.CallerID, Kind: enum.MessageKindCall,
		CallID: &c.ID, CallStatus: &c.Status, CallDurationS: durationS, ClientMessageID: "call:" + c.ID,
		CreatedAt: k.d.Clock.Now(), VoiceWaveform: model.Ints{},
	}
	if err := k.store.CreateMessage(ctx, m, true); err != nil {
		if errors.Is(err, ErrDuplicate) {
			return nil
		}
		return err
	}
	k.reader.announce(ctx, m, []string{c.CallerID, c.CalleeID}, false)
	return nil
}
