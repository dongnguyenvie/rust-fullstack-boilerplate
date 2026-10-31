package biz

import (
	"context"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/chats/model"
)

type messagesStore interface {
	// MessageByClientID finds a message by its sender and clientMessageId.
	MessageByClientID(ctx context.Context, senderID, clientMessageID string) (model.Message, bool, error)
	// Message finds a message by id (deleted ones included).
	Message(ctx context.Context, id string) (model.Message, bool, error)
	// CreateMessage inserts m and, when bump, moves the conversation's last message to it, in one
	// transaction; ErrDuplicate when sender + clientMessageId (or the call id) exists.
	CreateMessage(ctx context.Context, m model.Message, bump bool) error
	// SetPhotoStatus sets the screening result; deleted marks the message removed.
	SetPhotoStatus(ctx context.Context, id string, status enum.PhotoModerationStatus, deleted *time.Time) error
	// ApprovePhoto sets APPROVED and bumps the conversation, in one transaction.
	ApprovePhoto(ctx context.Context, id string) (model.Message, error)
	// MarkUnsent sets unsent_at.
	MarkUnsent(ctx context.Context, id string, at time.Time) (model.Message, error)
	// FileLocation is the storage key and bucket of a file.
	FileLocation(ctx context.Context, fileID string) (key, bucket string, err error)
}

// SendInput is one message to send; exactly one of Text, PhotoUploadID, GifID and VoiceUploadID.
type SendInput struct {
	ConversationID  string
	ClientMessageID string
	Text            string
	PhotoUploadID   string
	GifID           string
	VoiceUploadID   string
	VoiceDurationMs int
	VoiceWaveform   []int
	Confirmed       bool
}

// messageKind is CHA-5: exactly one content field decides the kind.
func messageKind(in SendInput, text string) (enum.MessageKind, error) {
	var kinds []enum.MessageKind
	if text != "" {
		kinds = append(kinds, enum.MessageKindText)
	}
	if in.PhotoUploadID != "" {
		kinds = append(kinds, enum.MessageKindPhoto)
	}
	if in.GifID != "" {
		kinds = append(kinds, enum.MessageKindGif)
	}
	if in.VoiceUploadID != "" {
		kinds = append(kinds, enum.MessageKindVoice)
	}
	if len(kinds) > 1 {
		if in.VoiceUploadID != "" {
			return "", model.ErrVoiceInvalid
		}
		return "", model.ErrPhotoUnsupported
	}
	if len(kinds) == 0 {
		return enum.MessageKindText, nil
	}
	return kinds[0], nil
}

// waveform is CHA-83: at most 48 samples, each clamped to 0–100.
func waveform(samples []int) model.Ints {
	if len(samples) > model.VoiceWaveformSamples {
		samples = samples[:model.VoiceWaveformSamples]
	}
	out := make(model.Ints, len(samples))
	for i, v := range samples {
		out[i] = min(100, max(0, v))
	}
	return out
}

// SendMessage is CHA-5..9, CHA-30..32, CHA-60..65, CHA-70..85. Idempotent on clientMessageId.
func (s *Service) SendMessage(ctx context.Context, userID string, in SendInput) (ChatMessage, error) {
	a, err := s.access(ctx, userID, in.ConversationID)
	if err != nil {
		return ChatMessage{}, err
	}
	if prev, ok, err := s.store.MessageByClientID(ctx, userID, in.ClientMessageID); err != nil {
		return ChatMessage{}, err
	} else if ok {
		return s.replay(ctx, prev, a)
	}

	text := strings.TrimSpace(in.Text)
	kind, err := messageKind(in, text)
	if err != nil {
		return ChatMessage{}, err
	}
	if kind == enum.MessageKindText {
		if text == "" {
			return ChatMessage{}, model.ErrMessageEmpty
		}
		if utf8.RuneCountInString(text) > model.TextMax {
			return ChatMessage{}, model.ErrMessageTooLong
		}
	}
	if kind == enum.MessageKindVoice && (in.VoiceDurationMs < model.VoiceMinMs || in.VoiceDurationMs > model.VoiceMaxMs) {
		return ChatMessage{}, model.ErrVoiceInvalid
	}
	// CHA-60: before any limit is consumed, so an "Edit" costs nothing.
	risky := kind == enum.MessageKindText && s.classifier.IsRisky(ctx, text)
	if risky && !in.Confirmed {
		return ChatMessage{}, model.ErrConfirmRequired
	}
	// CHA-73: checked before a slot is used, so a stale picker result costs nothing either.
	var gif *ProviderGif
	if kind == enum.MessageKindGif {
		if gif, err = s.gifs.ByID(ctx, in.GifID); err != nil || gif == nil {
			return ChatMessage{}, model.ErrGifUnavailable
		}
	}

	if err := s.consumeMessage(ctx, userID, a.ConversationID, kind); err != nil {
		return ChatMessage{}, err
	}
	if kind == enum.MessageKindText {
		if err := s.checkSpam(ctx, userID, a.ConversationID, text); err != nil {
			return ChatMessage{}, err
		}
	}

	m := model.Message{
		ID: newID(), ConversationID: a.ConversationID, SenderID: userID, Kind: kind,
		ClientMessageID: in.ClientMessageID, CreatedAt: s.clock.Now(), VoiceWaveform: model.Ints{},
	}
	var attached string
	switch kind {
	case enum.MessageKindText:
		m.Text = &text
	case enum.MessageKindGif:
		m.GifProvider, m.GifID, m.GifURL, m.GifStillURL = &gif.Provider, &gif.ID, &gif.URL, &gif.StillURL
		m.GifWidth, m.GifHeight = &gif.Width, &gif.Height
	case enum.MessageKindPhoto:
		if attached, err = s.attachFile(ctx, userID, in.PhotoUploadID, enum.FileFeatureTypeChatPhoto, model.ErrPhotoUnsupported); err != nil {
			return ChatMessage{}, err
		}
		m.PhotoFileID = &attached
		m.PhotoKey, m.PhotoBucket = s.fileLocation(ctx, attached)
		// MOD-11: every chat photo goes through moderation's screening first.
		m.PhotoStatus = ptr(enum.PhotoModerationStatusPending)
	case enum.MessageKindVoice:
		if attached, err = s.attachFile(ctx, userID, in.VoiceUploadID, enum.FileFeatureTypeChatVoice, model.ErrVoiceInvalid); err != nil {
			return ChatMessage{}, err
		}
		m.VoiceFileID = &attached
		m.VoiceKey, m.VoiceBucket = s.fileLocation(ctx, attached)
		m.VoiceDurationMs = &in.VoiceDurationMs
		m.VoiceWaveform = waveform(in.VoiceWaveform)
	}
	visible := m.PhotoStatus == nil

	// The message and its events commit together (ENG-91).
	err = s.store.InTx(ctx, func(ctx context.Context) error {
		if err := s.store.CreateMessage(ctx, m, visible); err != nil {
			return err
		}
		if visible {
			if err := s.delivered(ctx, m, a); err != nil {
				return err
			}
		} else if m.PhotoKey != nil && m.PhotoBucket != nil {
			err := s.events.Publish(ctx, model.TopicPhotoPending, model.PhotoPendingEvent{
				MessageID: m.ID, SenderID: userID, StorageKey: *m.PhotoKey, Bucket: *m.PhotoBucket,
			})
			if err != nil {
				return err
			}
		}
		if risky {
			return s.events.Publish(ctx, model.TopicSentAnyway, model.SentAnywayEvent{UserID: userID, ConversationID: a.ConversationID, MessageID: m.ID})
		}
		return nil
	})
	if err != nil {
		if attached != "" {
			_ = s.files.Release(ctx, attached)
		}
		if !errors.Is(err, ErrDuplicate) {
			return ChatMessage{}, err
		}
		// CHA-9: a concurrent retry won the insert.
		winner, ok, ferr := s.store.MessageByClientID(ctx, userID, in.ClientMessageID)
		if ferr != nil || !ok {
			return ChatMessage{}, err
		}
		return s.replay(ctx, winner, a)
	}
	return s.toChatMessage(ctx, m, userID, a.Other.LastReadMessageID), nil
}

// attachFile confirms the caller's upload and claims it for the message.
func (s *Service) attachFile(ctx context.Context, userID, uploadID string, feature enum.FileFeatureType, refusal error) (string, error) {
	f, err := s.confirmFile(ctx, userID, uploadID, feature, refusal)
	if err != nil {
		return "", err
	}
	ok, err := s.files.Attach(ctx, f.ID, userID)
	if err != nil {
		return "", err
	}
	if !ok {
		return "", refusal
	}
	return f.ID, nil
}

func (s *Service) fileLocation(ctx context.Context, fileID string) (key, bucket *string) {
	k, b, err := s.store.FileLocation(ctx, fileID)
	if err != nil || k == "" {
		return nil, nil
	}
	return &k, &b
}

// replay is CHA-9: the stored message, if it belongs to this conversation; another
// conversation's id is NOT_FOUND.
func (s *Service) replay(ctx context.Context, m model.Message, a Access) (ChatMessage, error) {
	if m.ConversationID != a.ConversationID {
		return ChatMessage{}, model.ErrNotFound
	}
	return s.toChatMessage(ctx, m, a.Me.UserID, a.Other.LastReadMessageID), nil
}

// delivered runs in the transaction that makes the message visible: chats.messageSent for
// notifications, matches and analytics commits with it; the realtime event to both members and
// the analytics event follow the commit.
func (s *Service) delivered(ctx context.Context, m model.Message, a Access) error {
	recipient := a.Other.UserID
	if a.Me.UserID != m.SenderID {
		recipient = a.Me.UserID
	}
	first := a.LastMessageID == nil
	dbtx.AfterCommit(ctx, func(ctx context.Context) {
		s.messageEvent(ctx, model.EventMessageAdded, m, []string{m.SenderID, recipient})
		if first {
			typ := "text"
			if m.Kind == enum.MessageKindPhoto {
				typ = "photo"
			}
			s.analytics.Capture(m.SenderID, "first_message_sent", map[string]any{"type": typ})
		}
	})
	var preview *string
	if m.Text != nil {
		r := []rune(*m.Text)
		if len(r) > model.PushPreviewMax {
			r = r[:model.PushPreviewMax]
		}
		preview = ptr(string(r))
	}
	return s.events.Publish(ctx, model.TopicMessageSent, model.MessageSentEvent{
		MessageID: m.ID, ConversationID: m.ConversationID, MatchID: a.MatchID, SenderID: m.SenderID,
		RecipientID: recipient, Kind: m.Kind, Text: preview, First: first, CreatedAt: m.CreatedAt,
	})
}

// ResolvePhoto is CHA-8: the screening result of a chat photo, called by moderation. An approved
// photo is delivered now; a rejected one is removed from history and its file released.
func (s *Service) ResolvePhoto(ctx context.Context, messageID string, approved bool) error {
	m, ok, err := s.store.Message(ctx, messageID)
	if err != nil || !ok || m.PhotoStatus == nil || *m.PhotoStatus != enum.PhotoModerationStatusPending {
		return err
	}
	status := enum.PhotoModerationStatusRejected
	if approved {
		status = enum.PhotoModerationStatusApproved
	}
	if m.UnsentAt != nil {
		// CHA-91: unsent while pending; the file stays for evidence (CHA-93), nothing is delivered.
		return s.store.SetPhotoStatus(ctx, messageID, status, nil)
	}
	if !approved {
		if err := s.store.SetPhotoStatus(ctx, messageID, status, ptr(s.clock.Now())); err != nil {
			return err
		}
		if m.PhotoFileID != nil {
			return s.files.Release(ctx, *m.PhotoFileID)
		}
		return nil
	}
	return s.store.InTx(ctx, func(ctx context.Context) error {
		updated, err := s.store.ApprovePhoto(ctx, messageID)
		if err != nil {
			return err
		}
		c, members, ok, err := s.store.Conversation(ctx, m.ConversationID)
		if err != nil {
			return err
		}
		me, other, paired := pair(members, m.SenderID)
		if !ok || c.ClosedAt != nil || !paired {
			return nil
		}
		// Not the first message of the conversation for analytics: a photo approved late is not.
		return s.delivered(ctx, updated, Access{ConversationID: c.ID, MatchID: c.MatchID, Me: me, Other: other, LastMessageID: ptr(updated.ID)})
	})
}

// UnsendMessage is CHA-90..92: hides the content of the caller's own message for both members
// within 15 minutes. The row keeps it for report evidence (CHA-93).
func (s *Service) UnsendMessage(ctx context.Context, userID, messageID string) (ChatMessage, error) {
	m, ok, err := s.store.Message(ctx, messageID)
	if err != nil {
		return ChatMessage{}, err
	}
	// CHA-114: a call log entry is never unsendable.
	if !ok || m.SenderID != userID || m.DeletedAt != nil || m.Kind == enum.MessageKindCall {
		return ChatMessage{}, model.ErrNotFound
	}
	a, err := s.access(ctx, userID, m.ConversationID)
	if err != nil {
		return ChatMessage{}, err
	}
	if m.UnsentAt != nil {
		return s.toChatMessage(ctx, m, userID, a.Other.LastReadMessageID), nil
	}
	now := s.clock.Now()
	if now.Sub(m.CreatedAt) > model.UnsendWindow {
		return ChatMessage{}, model.ErrUnsendExpired
	}
	updated, err := s.store.MarkUnsent(ctx, messageID, now)
	if err != nil {
		return ChatMessage{}, err
	}
	// A photo still in screening was never shown to the recipient; only the sender's devices need it.
	recipients := []string{userID, a.Other.UserID}
	if m.PhotoStatus != nil && *m.PhotoStatus == enum.PhotoModerationStatusPending {
		recipients = recipients[:1]
	}
	s.messageEvent(ctx, model.EventMessageUnsent, updated, recipients)
	return s.toChatMessage(ctx, updated, userID, a.Other.LastReadMessageID), nil
}

// addCallLog is CHA-114: the log entry of a final call, sent by the caller. Idempotent on the call
// id; moves the conversation to the top and reaches both members.
func (s *Service) addCallLog(ctx context.Context, c model.CallSession, durationS *int) error {
	m := model.Message{
		ID: newID(), ConversationID: c.ConversationID, SenderID: c.CallerID, Kind: enum.MessageKindCall,
		CallID: &c.ID, CallStatus: &c.Status, CallDurationS: durationS, ClientMessageID: "call:" + c.ID,
		CreatedAt: s.clock.Now(), VoiceWaveform: model.Ints{},
	}
	if err := s.store.CreateMessage(ctx, m, true); err != nil {
		if errors.Is(err, ErrDuplicate) {
			return nil
		}
		return err
	}
	s.messageEvent(ctx, model.EventMessageAdded, m, []string{c.CallerID, c.CalleeID})
	return nil
}
