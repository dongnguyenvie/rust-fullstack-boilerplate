package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
	profilesport "api/module/profiles/port"
)

// Views returned by the use cases, as clients see them (REST bodies and realtime payloads).

// ChatGif is a provider GIF, in search results and on a GIF message (CHA-72, CHA-73).
type ChatGif struct {
	ID       string `json:"id" doc:"Provider id; pass to sendMessage as gifId"`
	URL      string `json:"url" doc:"Animated GIF"`
	StillURL string `json:"stillUrl"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
	Title    string `json:"title"`
}

// ChatCallLog is the call a CALL message logs (CHA-114).
type ChatCallLog struct {
	ID        string          `json:"id"`
	Status    enum.CallStatus `json:"status" enum:"RINGING,ONGOING,ENDED,DECLINED,CANCELLED,MISSED"`
	DurationS *int            `json:"durationS"`
}

// ChatMessage is a message as one member sees it.
type ChatMessage struct {
	ID              string              `json:"id"`
	ConversationID  string              `json:"conversationId"`
	SenderID        string              `json:"senderId"`
	Kind            enum.MessageKind    `json:"kind" enum:"TEXT,PHOTO,GIF,VOICE,CALL"`
	Text            *string             `json:"text" doc:"Null on other kinds and once unsent (CHA-91)"`
	Gif             *ChatGif            `json:"gif" doc:"CHA-73, null once unsent"`
	PhotoURL        *string             `json:"photoUrl" doc:"Short-lived signed URL of a photo message"`
	VoiceURL        *string             `json:"voiceUrl" doc:"CHA-82: short-lived signed URL of a voice note"`
	VoiceDurationMs *int                `json:"voiceDurationMs" doc:"CHA-80, null once unsent"`
	VoiceWaveform   []int               `json:"voiceWaveform" doc:"CHA-83: amplitudes 0–100, empty once unsent"`
	Call            *ChatCallLog        `json:"call" doc:"CHA-114: set on CALL messages"`
	UnsentAt        *time.Time          `json:"unsentAt" doc:"CHA-91: set when the sender unsent it; the content fields are then empty"`
	UnsendableUntil *time.Time          `json:"unsendableUntil" doc:"CHA-90: own messages only, until when unsendMessage is accepted"`
	Mine            bool                `json:"mine" doc:"True when the viewer sent it"`
	Status          *enum.MessageStatus `json:"status" enum:"SENDING,SENT,READ" doc:"CHA-11, only on the viewer's own messages"`
	ClientMessageID string              `json:"clientMessageId"`
	CreatedAt       time.Time           `json:"createdAt"`
}

// ChatVideoCallSettings are the two video call switches of a conversation (CHA-101).
type ChatVideoCallSettings struct {
	Mine     bool `json:"mine"`
	Theirs   bool `json:"theirs"`
	Unlocked bool `json:"unlocked" doc:"Both on: the call button shows (CHA-100)"`
}

func videoCallSettings(me, other model.Member) ChatVideoCallSettings {
	return ChatVideoCallSettings{Mine: me.VideoCallsEnabled, Theirs: other.VideoCallsEnabled, Unlocked: me.VideoCallsEnabled && other.VideoCallsEnabled}
}

// ChatConversation is one conversation in the list or the chat header.
type ChatConversation struct {
	ID                     string                      `json:"id"`
	MatchID                string                      `json:"matchId"`
	OtherUserID            string                      `json:"otherUserId"`
	Other                  *profilesport.PublicProfile `json:"other" doc:"Null when the other member is not visible right now (MAT-23)"`
	LastMessage            *ChatMessage                `json:"lastMessage"`
	LastMessageAt          *time.Time                  `json:"lastMessageAt"`
	UnreadCount            int                         `json:"unreadCount" doc:"CHA-20"`
	OtherLastReadMessageID *string                     `json:"otherLastReadMessageId" doc:"The other member's read position, for read ticks (CHA-17)"`
	VideoCalls             ChatVideoCallSettings       `json:"videoCalls"`
	CreatedAt              time.Time                   `json:"createdAt"`
}

// ChatReadReceipt is a member's read position (CHA-17).
type ChatReadReceipt struct {
	ConversationID    string     `json:"conversationId"`
	UserID            string     `json:"userId"`
	LastReadMessageID *string    `json:"lastReadMessageId"`
	LastReadAt        *time.Time `json:"lastReadAt"`
}

func toReceipt(m model.Member) ChatReadReceipt {
	return ChatReadReceipt{ConversationID: m.ConversationID, UserID: m.UserID, LastReadMessageID: m.LastReadMessageID, LastReadAt: m.LastReadAt}
}

// ChatIcebreaker is a suggested opener for an empty conversation (CHA-50).
type ChatIcebreaker struct {
	Key  string `json:"key" doc:"Template key, e.g. interest.coffee, detail.job, generic.week"`
	Text string `json:"text"`
}

// ChatUnreadSummary is the tab badges (CHA-20).
type ChatUnreadSummary struct {
	Conversations int `json:"conversations" doc:"Open conversations with at least one unread message"`
	Messages      int `json:"messages" doc:"Unread messages across open conversations (the client shows 99+)"`
}

// ChatMatchSummary is the conversation part of a match row (MAT-21).
type ChatMatchSummary struct {
	ConversationID *string      `json:"conversationId" doc:"Null once the match has ended"`
	LastMessage    *ChatMessage `json:"lastMessage" doc:"Null for a new match with no message yet (MAT-20)"`
	UnreadCount    int          `json:"unreadCount"`
}

// toChatMessage is a stored message as viewerID sees it; otherLastRead is the other member's read
// position. Media URLs are signed here.
func (s *Service) toChatMessage(ctx context.Context, m model.Message, viewerID string, otherLastRead *string) ChatMessage {
	mine := m.SenderID == viewerID
	unsent := m.UnsentAt != nil
	out := ChatMessage{
		ID: m.ID, ConversationID: m.ConversationID, SenderID: m.SenderID, Kind: m.Kind,
		VoiceWaveform: []int{}, UnsentAt: m.UnsentAt, Mine: mine, ClientMessageID: m.ClientMessageID, CreatedAt: m.CreatedAt,
	}
	if mine {
		st := enum.MessageStatusSent
		switch {
		case m.PhotoStatus != nil && *m.PhotoStatus == enum.PhotoModerationStatusPending:
			st = enum.MessageStatusSending
		case otherLastRead != nil && *otherLastRead >= m.ID:
			st = enum.MessageStatusRead
		}
		out.Status = &st
		if !unsent && m.Kind != enum.MessageKindCall {
			out.UnsendableUntil = ptr(m.CreatedAt.Add(model.UnsendWindow))
		}
	}
	if m.CallID != nil && m.CallStatus != nil {
		out.Call = &ChatCallLog{ID: *m.CallID, Status: *m.CallStatus, DurationS: m.CallDurationS}
	}
	if unsent {
		// CHA-91: an unsent message keeps its kind and nothing else, for both members.
		return out
	}
	out.Text, out.VoiceDurationMs = m.Text, m.VoiceDurationMs
	if len(m.VoiceWaveform) > 0 {
		out.VoiceWaveform = []int(m.VoiceWaveform)
	}
	if m.GifID != nil && m.GifURL != nil && m.GifStillURL != nil {
		g := ChatGif{ID: *m.GifID, URL: *m.GifURL, StillURL: *m.GifStillURL, Width: 200, Height: 200}
		if m.GifWidth != nil {
			g.Width = *m.GifWidth
		}
		if m.GifHeight != nil {
			g.Height = *m.GifHeight
		}
		out.Gif = &g
	}
	out.PhotoURL = s.mediaURL(ctx, m.PhotoFileID)
	out.VoiceURL = s.mediaURL(ctx, m.VoiceFileID)
	return out
}

// mediaURL signs a private chat file for a few minutes; only members reach a message (CHA-2).
func (s *Service) mediaURL(ctx context.Context, fileID *string) *string {
	if fileID == nil {
		return nil
	}
	u, err := s.files.ReadURL(ctx, *fileID, model.MediaURLTTL)
	if err != nil {
		s.log.WarnContext(ctx, "chats: signing a media URL failed", "file", *fileID, "err", err)
		return nil
	}
	if u == "" {
		return nil
	}
	return &u
}
