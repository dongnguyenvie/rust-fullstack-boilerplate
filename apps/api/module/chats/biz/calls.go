package biz

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"time"

	"api/component/queue"
	"api/internal/enum"
	"api/module/chats/model"
)

// ErrCallBusy is returned by the store when a member of a new call already has an active one.
var ErrCallBusy = errors.New("chats: call busy")

type callsStore interface {
	// SetVideoCalls sets the member's switch.
	SetVideoCalls(ctx context.Context, conversationID, userID string, enabled bool) error
	// Members returns the members of a conversation.
	Members(ctx context.Context, conversationID string) ([]model.Member, error)
	// CreateCall inserts c after locking both members (in id order) and checking that neither has
	// an active call; ErrCallBusy otherwise.
	CreateCall(ctx context.Context, c model.CallSession) error
	// Call finds a call.
	Call(ctx context.Context, id string) (model.CallSession, bool, error)
	// ActiveCallsOf returns the active calls where any of userIDs is caller or callee.
	ActiveCallsOf(ctx context.Context, userIDs []string) ([]model.CallSession, error)
	// ActiveCallsOfConversation returns the active calls of a conversation.
	ActiveCallsOfConversation(ctx context.Context, conversationID string) ([]model.CallSession, error)
	// ActiveCallsOfMatch returns the active calls of a match's conversation.
	ActiveCallsOfMatch(ctx context.Context, matchID string) ([]model.CallSession, error)
	// AnswerCall moves a RINGING call to ONGOING; false when it was no longer ringing.
	AnswerCall(ctx context.Context, id string, at time.Time) (bool, error)
	// FinishCall moves an active call to a final status; false when it was already final.
	FinishCall(ctx context.Context, id string, status enum.CallStatus, reason *enum.CallEndReason, endedAt time.Time) (bool, error)
	// TouchCall sets last_alive_at of an ONGOING call; false when it is not ongoing.
	TouchCall(ctx context.Context, id string, at time.Time) (bool, error)
	// FirstName is the member's first name ("" when unknown).
	FirstName(ctx context.Context, userID string) (string, error)
}

// ChatCallJoin is what a client needs to connect to the provider room (CHA-104, CHA-105).
type ChatCallJoin struct {
	Provider  string    `json:"provider" doc:"livekit or stub (CHA-106)"`
	URL       *string   `json:"url" doc:"Provider server URL; null for the stub"`
	Token     string    `json:"token"`
	Room      string    `json:"room"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// VideoProvider is a managed WebRTC SFU (CHA-104); the API only names rooms and mints tokens,
// media never passes through it.
type VideoProvider interface {
	Name() string
	// CreateRoom is best effort (CHA-105).
	CreateRoom(ctx context.Context, room string)
	// Join is a short-lived token for one member and one room (CHA-105).
	Join(ctx context.Context, room, identity, displayName string) (ChatCallJoin, error)
	// CloseRoom disconnects everyone; best effort (CHA-112, CHA-115).
	CloseRoom(ctx context.Context, room string)
}

// ChatCall is a call as one member sees it.
type ChatCall struct {
	ID             string              `json:"id"`
	ConversationID string              `json:"conversationId"`
	CallerID       string              `json:"callerId"`
	CalleeID       string              `json:"calleeId"`
	OtherUserID    string              `json:"otherUserId" doc:"The other member; their public profile comes from the profiles operations"`
	Status         enum.CallStatus     `json:"status" enum:"RINGING,ONGOING,ENDED,DECLINED,CANCELLED,MISSED"`
	EndReason      *enum.CallEndReason `json:"endReason" enum:"LOCKED,UNAVAILABLE,DROPPED,TIME_LIMIT"`
	Outgoing       bool                `json:"outgoing" doc:"True when the viewer is the caller"`
	CreatedAt      time.Time           `json:"createdAt"`
	AnsweredAt     *time.Time          `json:"answeredAt"`
	EndedAt        *time.Time          `json:"endedAt"`
	DurationS      *int                `json:"durationS" doc:"Talk time of an ENDED call that was answered"`
	Join           *ChatCallJoin       `json:"join" doc:"Only on startCall, answerCall and joinCall responses"`
}

func talkTime(c model.CallSession, endedAt *time.Time) *int {
	if c.Status != enum.CallStatusEnded || c.AnsweredAt == nil || endedAt == nil {
		return nil
	}
	return ptr(max(0, int(math.Round(endedAt.Sub(*c.AnsweredAt).Seconds()))))
}

func toCall(c model.CallSession, viewerID string) ChatCall {
	return ChatCall{
		ID: c.ID, ConversationID: c.ConversationID, CallerID: c.CallerID, CalleeID: c.CalleeID, OtherUserID: c.Other(viewerID),
		Status: c.Status, EndReason: c.EndReason, Outgoing: c.CallerID == viewerID, CreatedAt: c.CreatedAt,
		AnsweredAt: c.AnsweredAt, EndedAt: c.EndedAt, DurationS: talkTime(c, c.EndedAt),
	}
}

// finalEvent is the event each final status is announced with.
var finalEvent = map[enum.CallStatus]enum.CallEventType{
	enum.CallStatusEnded:     enum.CallEventTypeEnded,
	enum.CallStatusDeclined:  enum.CallEventTypeDeclined,
	enum.CallStatusCancelled: enum.CallEventTypeCancelled,
	enum.CallStatusMissed:    enum.CallEventTypeMissed,
}

// SetVideoCalls is CHA-100..103: the member's switch; turning it off ends an active call.
func (s *Service) SetVideoCalls(ctx context.Context, userID, conversationID string, enabled bool) (ChatVideoCallSettings, error) {
	a, err := s.access(ctx, userID, conversationID)
	if err != nil {
		return ChatVideoCallSettings{}, err
	}
	if err := s.store.SetVideoCalls(ctx, conversationID, userID, enabled); err != nil {
		return ChatVideoCallSettings{}, err
	}
	if !enabled {
		active, err := s.store.ActiveCallsOfConversation(ctx, conversationID)
		if err != nil {
			return ChatVideoCallSettings{}, err
		}
		for _, c := range active {
			if _, err := s.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonLocked), s.clock.Now()); err != nil {
				return ChatVideoCallSettings{}, err
			}
		}
	}
	s.callEvent(ctx, []string{userID, a.Other.UserID}, enum.CallEventTypeSettingsChanged, conversationID, nil)
	me := a.Me
	me.VideoCallsEnabled = enabled
	return videoCallSettings(me, a.Other), nil
}

// settings is CHA-101 for one member, read again when SETTINGS_CHANGED is delivered.
func (s *Service) settings(ctx context.Context, userID, conversationID string) *ChatVideoCallSettings {
	members, err := s.store.Members(ctx, conversationID)
	if err != nil {
		return nil
	}
	me, other, ok := pair(members, userID)
	if !ok {
		return nil
	}
	return ptr(videoCallSettings(me, other))
}

// StartCall is CHA-109: rings the other member; returns the caller's join.
func (s *Service) StartCall(ctx context.Context, userID, conversationID string) (ChatCall, error) {
	a, err := s.access(ctx, userID, conversationID)
	if err != nil {
		return ChatCall{}, err
	}
	if !a.Me.VideoCallsEnabled || !a.Other.VideoCallsEnabled {
		return ChatCall{}, model.ErrCallsLocked
	}
	calleeID := a.Other.UserID
	if err := s.sweep(ctx, []string{userID, calleeID}); err != nil {
		return ChatCall{}, err
	}
	if err := s.consumeCallStart(ctx, userID, conversationID); err != nil {
		return ChatCall{}, err
	}
	now := s.clock.Now()
	id := newID()
	c := model.CallSession{
		ID: id, ConversationID: conversationID, CallerID: userID, CalleeID: calleeID, Status: enum.CallStatusRinging,
		Provider: s.video.Name(), Room: model.RoomName(id), CreatedAt: now, UpdatedAt: now,
	}
	err = s.store.InTx(ctx, func(ctx context.Context) error {
		if err := s.store.CreateCall(ctx, c); err != nil {
			return err
		}
		return s.events.Publish(ctx, model.TopicCallRinging, model.CallEvent{CallID: id, ConversationID: conversationID, CallerID: userID, CalleeID: calleeID})
	})
	if err != nil {
		if errors.Is(err, ErrCallBusy) {
			return ChatCall{}, model.ErrCallBusy
		}
		return ChatCall{}, err
	}
	s.video.CreateRoom(ctx, c.Room)
	s.scheduleTimeout(ctx, id, model.CallTimeoutRing, model.CallRing)
	s.callEvent(ctx, []string{userID, calleeID}, enum.CallEventTypeRinging, conversationID, &c)
	return s.withJoin(ctx, c, userID)
}

// AnswerCall is CHA-111: the first device to answer wins; a call no longer ringing comes back
// unchanged.
func (s *Service) AnswerCall(ctx context.Context, userID, callID string) (ChatCall, error) {
	c, err := s.participantCall(ctx, userID, callID, false)
	if err != nil {
		return ChatCall{}, err
	}
	if c.Status != enum.CallStatusRinging {
		return toCall(c, userID), nil
	}
	if err := s.assertReachable(ctx, c, userID); err != nil {
		return ChatCall{}, err
	}
	moved, err := s.store.AnswerCall(ctx, callID, s.clock.Now())
	if err != nil {
		return ChatCall{}, err
	}
	current, _, err := s.store.Call(ctx, callID)
	if err != nil {
		return ChatCall{}, err
	}
	if !moved {
		return toCall(current, userID), nil
	}
	s.scheduleTimeout(ctx, callID, model.CallTimeoutTimeLimit, model.CallMaxDuration)
	s.callEvent(ctx, []string{c.CallerID, c.CalleeID}, enum.CallEventTypeAccepted, c.ConversationID, &current)
	return s.withJoin(ctx, current, userID)
}

// DeclineCall is CHA-111.
func (s *Service) DeclineCall(ctx context.Context, userID, callID string) (ChatCall, error) {
	c, err := s.participantCall(ctx, userID, callID, false)
	if err != nil {
		return ChatCall{}, err
	}
	if c.Status != enum.CallStatusRinging {
		return toCall(c, userID), nil
	}
	current, err := s.finish(ctx, c, enum.CallStatusDeclined, nil, s.clock.Now())
	return toCall(current, userID), err
}

// EndCall is CHA-112: cancel, decline or hang up, depending on who and when.
func (s *Service) EndCall(ctx context.Context, userID, callID string) (ChatCall, error) {
	c, err := s.participantCall(ctx, userID, callID, true)
	if err != nil {
		return ChatCall{}, err
	}
	switch c.Status {
	case enum.CallStatusRinging:
		status := enum.CallStatusDeclined
		if c.CallerID == userID {
			status = enum.CallStatusCancelled
		}
		c, err = s.finish(ctx, c, status, nil, s.clock.Now())
	case enum.CallStatusOngoing:
		c, err = s.finish(ctx, c, enum.CallStatusEnded, nil, s.clock.Now())
	}
	return toCall(c, userID), err
}

// JoinCall is a fresh provider token: the caller while ringing, either member while ongoing.
func (s *Service) JoinCall(ctx context.Context, userID, callID string) (ChatCall, error) {
	c, err := s.participantCall(ctx, userID, callID, true)
	if err != nil {
		return ChatCall{}, err
	}
	if c.Status != enum.CallStatusOngoing && (c.Status != enum.CallStatusRinging || c.CallerID != userID) {
		return ChatCall{}, model.ErrNotFound
	}
	if err := s.assertReachable(ctx, c, userID); err != nil {
		return ChatCall{}, err
	}
	return s.withJoin(ctx, c, userID)
}

// KeepCallAlive is CHA-113: false once the call is final; an unreachable pair (CHA-115) ends it.
func (s *Service) KeepCallAlive(ctx context.Context, userID, callID string) (bool, error) {
	c, err := s.participantCall(ctx, userID, callID, true)
	if err != nil {
		return false, err
	}
	if c.Status != enum.CallStatusOngoing {
		return false, nil
	}
	if !s.canAccess(ctx, userID, c.ConversationID) {
		_, err := s.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonUnavailable), s.clock.Now())
		return false, err
	}
	return s.store.TouchCall(ctx, callID, s.clock.Now())
}

// ActiveCall is CHA-118: the member's ringing or ongoing call (app start, push tap, foreground),
// after the stale ones are settled.
func (s *Service) ActiveCall(ctx context.Context, userID string) (*ChatCall, error) {
	if err := s.sweep(ctx, []string{userID}); err != nil {
		return nil, err
	}
	calls, err := s.store.ActiveCallsOf(ctx, []string{userID})
	if err != nil || len(calls) == 0 {
		return nil, err
	}
	latest := calls[0]
	for _, c := range calls[1:] {
		if c.CreatedAt.After(latest.CreatedAt) {
			latest = c
		}
	}
	if !s.canAccess(ctx, userID, latest.ConversationID) {
		return nil, nil
	}
	return ptr(toCall(latest, userID)), nil
}

// CallRinging reports whether the call is still ringing (the quiet rule of an incoming-call push).
func (s *Service) CallRinging(ctx context.Context, callID string) (bool, error) {
	c, ok, err := s.store.Call(ctx, callID)
	return ok && c.Status == enum.CallStatusRinging, err
}

// HandleCallTimeout is the chats.call-timeout job (CHA-110, CHA-113).
func (s *Service) HandleCallTimeout(ctx context.Context, job queue.Job) error {
	var p model.CallTimeoutJob
	if err := json.Unmarshal(job.Payload, &p); err != nil {
		return queue.Permanent(err)
	}
	c, ok, err := s.store.Call(ctx, p.CallID)
	if err != nil || !ok {
		return err
	}
	switch {
	case p.Kind == model.CallTimeoutRing && c.Status == enum.CallStatusRinging:
		_, err = s.finish(ctx, c, enum.CallStatusMissed, nil, s.clock.Now())
	case p.Kind == model.CallTimeoutTimeLimit && c.Status == enum.CallStatusOngoing:
		_, err = s.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonTimeLimit), s.clock.Now())
	}
	return err
}

// endCallsOfMatch is CHA-115: the call of an ended match ends with it.
func (s *Service) endCallsOfMatch(ctx context.Context, matchID string) {
	calls, err := s.store.ActiveCallsOfMatch(ctx, matchID)
	if err == nil {
		for _, c := range calls {
			if _, err = s.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonUnavailable), s.clock.Now()); err != nil {
				break
			}
		}
	}
	if err != nil {
		s.log.ErrorContext(ctx, "chats: ending the calls of a match failed", "match", matchID, "err", err)
	}
}

// finish moves an active call to a final status once (a conditional update, so a racing timeout
// or hang-up does nothing), then closes the room, writes the call log (CHA-114) and tells both
// members.
func (s *Service) finish(ctx context.Context, c model.CallSession, status enum.CallStatus, reason *enum.CallEndReason, endedAt time.Time) (model.CallSession, error) {
	var moved bool
	err := s.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if moved, err = s.store.FinishCall(ctx, c.ID, status, reason, endedAt); err != nil || !moved {
			return err
		}
		if status == enum.CallStatusMissed {
			return s.events.Publish(ctx, model.TopicCallMissed, model.CallEvent{CallID: c.ID, ConversationID: c.ConversationID, CallerID: c.CallerID, CalleeID: c.CalleeID})
		}
		return nil
	})
	if err != nil {
		return c, err
	}
	current, _, err := s.store.Call(ctx, c.ID)
	if err != nil || !moved {
		return current, err
	}
	s.video.CloseRoom(ctx, c.Room)
	if err := s.addCallLog(ctx, current, talkTime(current, &endedAt)); err != nil {
		s.log.ErrorContext(ctx, "chats: call log failed", "call", c.ID, "err", err)
	}
	s.callEvent(ctx, []string{c.CallerID, c.CalleeID}, finalEvent[status], c.ConversationID, &current)
	return current, nil
}

// sweep is CHA-110, CHA-113: settles the members' calls that outlived their ring, their
// keep-alives or the time limit, in case a job was lost.
func (s *Service) sweep(ctx context.Context, userIDs []string) error {
	calls, err := s.store.ActiveCallsOf(ctx, userIDs)
	if err != nil {
		return err
	}
	now := s.clock.Now()
	for _, c := range calls {
		switch {
		case c.Status == enum.CallStatusRinging && now.Sub(c.CreatedAt) > model.CallRing:
			_, err = s.finish(ctx, c, enum.CallStatusMissed, nil, now)
		case c.Status == enum.CallStatusOngoing:
			alive := c.CreatedAt
			if c.LastAliveAt != nil {
				alive = *c.LastAliveAt
			} else if c.AnsweredAt != nil {
				alive = *c.AnsweredAt
			}
			if now.Sub(alive) > model.CallStale {
				_, err = s.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonDropped), alive)
			} else if c.AnsweredAt != nil && now.Sub(*c.AnsweredAt) > model.CallMaxDuration {
				_, err = s.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonTimeLimit), now)
			}
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// participantCall is the call if the member is in it (as callee, or either when either), else
// NOT_FOUND.
func (s *Service) participantCall(ctx context.Context, userID, callID string, either bool) (model.CallSession, error) {
	c, ok, err := s.store.Call(ctx, callID)
	if err != nil {
		return c, err
	}
	if !ok || (c.CalleeID != userID && (!either || c.CallerID != userID)) {
		return c, model.ErrNotFound
	}
	return c, nil
}

// assertReachable is CHA-115: an unreachable pair ends the call and the caller gets NOT_FOUND.
func (s *Service) assertReachable(ctx context.Context, c model.CallSession, userID string) error {
	if s.canAccess(ctx, userID, c.ConversationID) {
		return nil
	}
	if _, err := s.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonUnavailable), s.clock.Now()); err != nil {
		return err
	}
	return model.ErrNotFound
}

func (s *Service) withJoin(ctx context.Context, c model.CallSession, userID string) (ChatCall, error) {
	name, err := s.store.FirstName(ctx, userID)
	if err != nil {
		return ChatCall{}, err
	}
	join, err := s.video.Join(ctx, c.Room, userID, name)
	if err != nil {
		return ChatCall{}, err
	}
	out := toCall(c, userID)
	out.Join = &join
	return out, nil
}

// scheduleTimeout queues the ring or time-limit check; on failure the sweep on the next start or
// read settles the call instead.
func (s *Service) scheduleTimeout(ctx context.Context, callID, kind string, delay time.Duration) {
	raw, _ := json.Marshal(model.CallTimeoutJob{CallID: callID, Kind: kind})
	if _, err := s.jobs.EnqueueIn(ctx, delay, model.JobCallTimeout, raw, queue.WithID(model.JobCallTimeout+":"+kind+":"+callID)); err != nil {
		s.log.WarnContext(ctx, "chats: scheduling a call timeout failed", "call", callID, "kind", kind, "err", err)
	}
}
