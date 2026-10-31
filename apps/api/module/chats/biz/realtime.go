package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// Realtime payloads (the `data` of the envelopes on GET /v1/realtime). Each replaces one GraphQL
// subscription; every event goes to the member's own connections only, the member's other devices
// included, and the client filters by conversationId where it watches one conversation.

// ChatMessageData is messageAdded (CHA-13) and messageUnsent (CHA-92, the placeholder
// replaces the message by id).
type ChatMessageData struct {
	Message ChatMessage `json:"message"`
}

// ChatTypingData is typingChanged (CHA-19): the other member's typing state.
type ChatTypingData struct {
	ConversationID string `json:"conversationId"`
	UserID         string `json:"userId"`
	IsTyping       bool   `json:"isTyping"`
}

// ChatReadData is conversationRead (CHA-17), the member's own receipts included.
type ChatReadData struct {
	Receipt ChatReadReceipt `json:"receipt"`
}

// ChatCallChangedData is callChanged (CHA-118). Call is null on SETTINGS_CHANGED and when the
// call is no longer visible; VideoCalls is set on SETTINGS_CHANGED.
type ChatCallChangedData struct {
	Type           enum.CallEventType     `json:"type" enum:"RINGING,ACCEPTED,DECLINED,CANCELLED,MISSED,ENDED,SETTINGS_CHANGED"`
	ConversationID string                 `json:"conversationId"`
	Call           *ChatCall              `json:"call"`
	VideoCalls     *ChatVideoCallSettings `json:"videoCalls"`
}

// messageEvent sends a message to each member as that member sees it, after checking on delivery
// that the member still reaches the conversation (CHA-29).
func (s *Service) messageEvent(ctx context.Context, typ string, m model.Message, userIDs []string) {
	for _, uid := range userIDs {
		a, err := s.access(ctx, uid, m.ConversationID)
		if err != nil {
			continue
		}
		s.send(ctx, uid, typ, ChatMessageData{Message: s.toChatMessage(ctx, m, uid, a.Other.LastReadMessageID)})
	}
}

// callEvent tells each member of a call what changed, with the call or the switches as that
// member sees them.
func (s *Service) callEvent(ctx context.Context, userIDs []string, typ enum.CallEventType, conversationID string, call *model.CallSession) {
	for _, uid := range userIDs {
		ev := ChatCallChangedData{Type: typ, ConversationID: conversationID}
		if call != nil && (call.CallerID == uid || call.CalleeID == uid) {
			ev.Call = ptr(toCall(*call, uid))
		}
		if typ == enum.CallEventTypeSettingsChanged {
			ev.VideoCalls = s.settings(ctx, uid, conversationID)
		}
		s.send(ctx, uid, model.EventCallChanged, ev)
	}
}
