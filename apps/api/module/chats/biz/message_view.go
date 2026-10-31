package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
)

// Gif is a provider GIF, in search results and on a GIF message (CHA-72, CHA-73).
type Gif struct {
	ID       string
	URL      string
	StillURL string
	Width    int
	Height   int
	Title    string
}

// CallLog is the call a CALL message logs (CHA-114).
type CallLog struct {
	ID        string
	Status    enum.CallStatus
	DurationS *int
}

// MessageView is a message as one member sees it.
type MessageView struct {
	ID              string
	ConversationID  string
	SenderID        string
	Kind            enum.MessageKind
	Text            *string
	Gif             *Gif
	PhotoURL        *string
	VoiceURL        *string
	VoiceDurationMs *int
	VoiceWaveform   []int
	Call            *CallLog
	UnsentAt        *time.Time
	UnsendableUntil *time.Time
	Mine            bool
	Status          *enum.MessageStatus
	ClientMessageID string
	CreatedAt       time.Time
}

// message is a stored message as viewerID sees it; otherLastRead is the other member's read
// position. Media URLs are signed here.
func (r reader) message(ctx context.Context, m model.Message, viewerID string, otherLastRead *string) MessageView {
	mine := m.SenderID == viewerID
	unsent := m.UnsentAt != nil
	out := MessageView{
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
		out.Call = &CallLog{ID: *m.CallID, Status: *m.CallStatus, DurationS: m.CallDurationS}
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
		g := Gif{ID: *m.GifID, URL: *m.GifURL, StillURL: *m.GifStillURL, Width: 200, Height: 200}
		if m.GifWidth != nil {
			g.Width = *m.GifWidth
		}
		if m.GifHeight != nil {
			g.Height = *m.GifHeight
		}
		out.Gif = &g
	}
	out.PhotoURL = mediaURL(ctx, r.d, m.PhotoFileID)
	out.VoiceURL = mediaURL(ctx, r.d, m.VoiceFileID)
	return out
}
