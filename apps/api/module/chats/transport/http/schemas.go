package http

import (
	"time"

	"api/common/paging"
	"api/internal/enum"
	"api/module/chats/biz"
	profilesport "api/module/profiles/port"
)

// ConversationPath is the conversation of an operation.
type ConversationPath struct {
	ConversationID string `path:"conversationId" format:"uuid"`
}

// CallPath is the call of an operation.
type CallPath struct {
	CallID string `path:"callId" format:"uuid"`
}

// ChatGif is a provider GIF, in search results and on a GIF message (CHA-72, CHA-73).
type ChatGif struct {
	ID       string `json:"id" doc:"Provider id; pass to sendMessage as gifId"`
	URL      string `json:"url" doc:"Animated GIF"`
	StillURL string `json:"stillUrl"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
	Title    string `json:"title"`
}

func chatGifOf(g biz.Gif) ChatGif {
	return ChatGif{ID: g.ID, URL: g.URL, StillURL: g.StillURL, Width: g.Width, Height: g.Height, Title: g.Title}
}

func chatGifPageOf(p paging.Page[biz.Gif]) paging.Page[ChatGif] {
	data := make([]ChatGif, len(p.Data))
	for i, g := range p.Data {
		data[i] = chatGifOf(g)
	}
	return paging.Page[ChatGif]{Data: data, PageInfo: p.PageInfo}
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

func chatMessageOf(m biz.MessageView) ChatMessage {
	out := ChatMessage{
		ID: m.ID, ConversationID: m.ConversationID, SenderID: m.SenderID, Kind: m.Kind, Text: m.Text,
		PhotoURL: m.PhotoURL, VoiceURL: m.VoiceURL, VoiceDurationMs: m.VoiceDurationMs, VoiceWaveform: m.VoiceWaveform,
		UnsentAt: m.UnsentAt, UnsendableUntil: m.UnsendableUntil, Mine: m.Mine, Status: m.Status,
		ClientMessageID: m.ClientMessageID, CreatedAt: m.CreatedAt,
	}
	if m.Gif != nil {
		g := chatGifOf(*m.Gif)
		out.Gif = &g
	}
	if m.Call != nil {
		out.Call = &ChatCallLog{ID: m.Call.ID, Status: m.Call.Status, DurationS: m.Call.DurationS}
	}
	return out
}

func chatMessagePtrOf(m *biz.MessageView) *ChatMessage {
	if m == nil {
		return nil
	}
	out := chatMessageOf(*m)
	return &out
}

// ChatMessageOutputBody is the body of sendMessage and unsendMessage.
type ChatMessageOutputBody struct {
	Message ChatMessage `json:"message"`
}

// ChatVideoCallSettings are the two video call switches of a conversation (CHA-101).
type ChatVideoCallSettings struct {
	Mine     bool `json:"mine"`
	Theirs   bool `json:"theirs"`
	Unlocked bool `json:"unlocked" doc:"Both on: the call button shows (CHA-100)"`
}

func chatVideoCallSettingsOf(v biz.VideoCallSettings) ChatVideoCallSettings {
	return ChatVideoCallSettings{Mine: v.Mine, Theirs: v.Theirs, Unlocked: v.Unlocked}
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

func chatConversationOf(c biz.ConversationView) ChatConversation {
	return ChatConversation{
		ID: c.ID, MatchID: c.MatchID, OtherUserID: c.OtherUserID, Other: c.Other, LastMessage: chatMessagePtrOf(c.LastMessage),
		LastMessageAt: c.LastMessageAt, UnreadCount: c.UnreadCount, OtherLastReadMessageID: c.OtherLastReadMessageID,
		VideoCalls: chatVideoCallSettingsOf(c.VideoCalls), CreatedAt: c.CreatedAt,
	}
}

// ChatReadReceipt is a member's read position (CHA-17).
type ChatReadReceipt struct {
	ConversationID    string     `json:"conversationId"`
	UserID            string     `json:"userId"`
	LastReadMessageID *string    `json:"lastReadMessageId"`
	LastReadAt        *time.Time `json:"lastReadAt"`
}

func chatReadReceiptOf(r biz.ReadReceipt) ChatReadReceipt {
	return ChatReadReceipt{ConversationID: r.ConversationID, UserID: r.UserID, LastReadMessageID: r.LastReadMessageID, LastReadAt: r.LastReadAt}
}

// ChatCallJoin is what a client needs to connect to the provider room (CHA-104, CHA-105).
type ChatCallJoin struct {
	Provider  string    `json:"provider" doc:"livekit or stub (CHA-106)"`
	URL       *string   `json:"url" doc:"Provider server URL; null for the stub"`
	Token     string    `json:"token"`
	Room      string    `json:"room"`
	ExpiresAt time.Time `json:"expiresAt"`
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

func chatCallOf(c biz.CallView) ChatCall {
	out := ChatCall{
		ID: c.ID, ConversationID: c.ConversationID, CallerID: c.CallerID, CalleeID: c.CalleeID, OtherUserID: c.OtherUserID,
		Status: c.Status, EndReason: c.EndReason, Outgoing: c.Outgoing, CreatedAt: c.CreatedAt,
		AnsweredAt: c.AnsweredAt, EndedAt: c.EndedAt, DurationS: c.DurationS,
	}
	if j := c.Join; j != nil {
		out.Join = &ChatCallJoin{Provider: j.Provider, URL: j.URL, Token: j.Token, Room: j.Room, ExpiresAt: j.ExpiresAt}
	}
	return out
}

func chatCallPtrOf(c *biz.CallView) *ChatCall {
	if c == nil {
		return nil
	}
	out := chatCallOf(*c)
	return &out
}

// ChatCallOutputBody is the body of the call operations.
type ChatCallOutputBody struct {
	Call ChatCall `json:"call"`
}

// ChatOkOutputBody is the body of setTyping, setConversationViewing and keepCallAlive.
type ChatOkOutputBody struct {
	Ok bool `json:"ok"`
}

// CreateChatUploadInput is the input of createChatPhotoUpload and createChatVoiceUpload.
type CreateChatUploadInput struct {
	Body struct {
		ContentType string `json:"contentType" doc:"Photo: image/jpeg, image/png, image/heic (CHA-7). Voice: audio/mp4, audio/aac, audio/webm (CHA-81)"`
		SizeBytes   int    `json:"sizeBytes" minimum:"1" doc:"Photo at most 10 MB, voice note at most 2 MB"`
	}
}

// ChatUploadSlot is a private presigned PUT for a chat photo or voice note.
type ChatUploadSlot struct {
	UploadID  string    `json:"uploadId" doc:"Pass to sendMessage as photoUploadId or voiceUploadId"`
	UploadURL string    `json:"uploadUrl"`
	ExpiresAt time.Time `json:"expiresAt"`
}

func chatUploadSlotOf(s biz.UploadSlot) ChatUploadSlot {
	return ChatUploadSlot{UploadID: s.UploadID, UploadURL: s.UploadURL, ExpiresAt: s.ExpiresAt}
}
