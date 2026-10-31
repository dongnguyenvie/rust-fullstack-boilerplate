package biz

import (
	"context"
	"errors"
	"strings"
	"unicode/utf8"

	"api/common/ids"
	"api/internal/enum"
	"api/module/chats/model"
)

// ErrDuplicate is returned by the store when a unique key (sender + clientMessageId, call id)
// already exists.
var ErrDuplicate = errors.New("chats: duplicate")

// Classifier is the CHA-60 "Are you sure?" check: true when the text should get the prompt. It
// never fails (a provider error falls back to the word list).
type Classifier interface {
	IsRisky(ctx context.Context, text string) bool
}

// SendMessageStore is what sending a message needs from storage.
type SendMessageStore interface {
	ReaderStore
	// InTx runs fn in a transaction (a savepoint inside one), so a change and its event commit
	// together (ENG-489).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// MessageByClientID is a message by its sender and clientMessageId, or nil.
	MessageByClientID(ctx context.Context, senderID, clientMessageID string) (*model.Message, error)
	// CreateMessage inserts m and, when bump, moves the conversation's last message to it, in one
	// transaction; ErrDuplicate when sender + clientMessageId (or the call id) exists.
	CreateMessage(ctx context.Context, m model.Message, bump bool) error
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

// SendMessage is CHA-5..9, CHA-30..32, CHA-60..65, CHA-70..85: text, photo, GIF or voice note.
// Idempotent on clientMessageId.
type SendMessage struct {
	store  SendMessageStore
	reader reader
	d      Deps
}

// NewSendMessage returns the use case.
func NewSendMessage(store SendMessageStore, d Deps) *SendMessage {
	return &SendMessage{store: store, reader: newReader(store, d), d: d}
}

// Run checks, rate limits and stores the message, then delivers it (a photo after screening).
func (u *SendMessage) Run(ctx context.Context, userID string, in SendInput) (MessageView, error) {
	a, err := u.reader.access(ctx, userID, in.ConversationID)
	if err != nil {
		return MessageView{}, err
	}
	if prev, err := u.store.MessageByClientID(ctx, userID, in.ClientMessageID); err != nil {
		return MessageView{}, err
	} else if prev != nil {
		return u.replay(ctx, *prev, a)
	}

	text := strings.TrimSpace(in.Text)
	kind, err := messageKind(in, text)
	if err != nil {
		return MessageView{}, err
	}
	if kind == enum.MessageKindText {
		if text == "" {
			return MessageView{}, model.ErrMessageEmpty
		}
		if utf8.RuneCountInString(text) > model.TextMax {
			return MessageView{}, model.ErrMessageTooLong
		}
	}
	if kind == enum.MessageKindVoice && (in.VoiceDurationMs < model.VoiceMinMs || in.VoiceDurationMs > model.VoiceMaxMs) {
		return MessageView{}, model.ErrVoiceInvalid
	}
	// CHA-60: before any limit is consumed, so an "Edit" costs nothing.
	risky := kind == enum.MessageKindText && u.d.Classifier.IsRisky(ctx, text)
	if risky && !in.Confirmed {
		return MessageView{}, model.ErrConfirmRequired
	}
	// CHA-73: checked before a slot is used, so a stale picker result costs nothing either.
	var gif *ProviderGif
	if kind == enum.MessageKindGif {
		if gif, err = u.d.Gifs.ByID(ctx, in.GifID); err != nil || gif == nil {
			return MessageView{}, model.ErrGifUnavailable
		}
	}

	if err := consumeMessage(ctx, u.d, userID, a.ConversationID, kind); err != nil {
		return MessageView{}, err
	}
	if kind == enum.MessageKindText {
		if err := checkSpam(ctx, u.d, userID, a.ConversationID, text); err != nil {
			return MessageView{}, err
		}
	}

	m := model.Message{
		ID: ids.New(), ConversationID: a.ConversationID, SenderID: userID, Kind: kind,
		ClientMessageID: in.ClientMessageID, CreatedAt: u.d.Clock.Now(), VoiceWaveform: model.Ints{},
	}
	attached, err := u.content(ctx, &m, userID, in, text, gif)
	if err != nil {
		return MessageView{}, err
	}
	if err := u.store.InTx(ctx, func(ctx context.Context) error { return u.save(ctx, m, a, risky) }); err != nil {
		if attached != "" {
			_ = u.d.Files.Release(ctx, attached)
		}
		if !errors.Is(err, ErrDuplicate) {
			return MessageView{}, err
		}
		// CHA-9: a concurrent retry won the insert.
		winner, ferr := u.store.MessageByClientID(ctx, userID, in.ClientMessageID)
		if ferr != nil || winner == nil {
			return MessageView{}, err
		}
		return u.replay(ctx, *winner, a)
	}
	return u.reader.message(ctx, m, userID, a.Other.LastReadMessageID), nil
}

// content fills the message's content fields of its kind; attached is the claimed file id.
func (u *SendMessage) content(ctx context.Context, m *model.Message, userID string, in SendInput, text string, gif *ProviderGif) (attached string, err error) {
	switch m.Kind {
	case enum.MessageKindText:
		m.Text = &text
	case enum.MessageKindGif:
		m.GifProvider, m.GifID, m.GifURL, m.GifStillURL = &gif.Provider, &gif.ID, &gif.URL, &gif.StillURL
		m.GifWidth, m.GifHeight = &gif.Width, &gif.Height
	case enum.MessageKindPhoto:
		f, err := attachFile(ctx, u.d, userID, in.PhotoUploadID, enum.FileFeatureTypeChatPhoto, model.ErrPhotoUnsupported)
		if err != nil {
			return "", err
		}
		m.PhotoFileID = &f.ID
		m.PhotoKey, m.PhotoBucket = location(f.StorageKey, f.Bucket)
		// MOD-11: every chat photo goes through moderation's screening first.
		m.PhotoStatus = ptr(enum.PhotoModerationStatusPending)
		return f.ID, nil
	case enum.MessageKindVoice:
		f, err := attachFile(ctx, u.d, userID, in.VoiceUploadID, enum.FileFeatureTypeChatVoice, model.ErrVoiceInvalid)
		if err != nil {
			return "", err
		}
		m.VoiceFileID = &f.ID
		m.VoiceKey, m.VoiceBucket = location(f.StorageKey, f.Bucket)
		m.VoiceDurationMs = &in.VoiceDurationMs
		m.VoiceWaveform = waveform(in.VoiceWaveform)
		return f.ID, nil
	}
	return "", nil
}

// save stores the message with its events, which commit together (ENG-91): a visible message is
// delivered, a photo waits for screening; a risky text sent anyway is counted (CHA-65).
func (u *SendMessage) save(ctx context.Context, m model.Message, a Access, risky bool) error {
	visible := m.PhotoStatus == nil
	if err := u.store.CreateMessage(ctx, m, visible); err != nil {
		return err
	}
	if visible {
		if err := delivered(ctx, u.reader, m, a); err != nil {
			return err
		}
	} else if m.PhotoKey != nil && m.PhotoBucket != nil {
		err := u.d.Events.Publish(ctx, model.TopicPhotoPending, model.PhotoPendingEvent{
			MessageID: m.ID, SenderID: m.SenderID, StorageKey: *m.PhotoKey, Bucket: *m.PhotoBucket,
		})
		if err != nil {
			return err
		}
	}
	if risky {
		return u.d.Events.Publish(ctx, model.TopicSentAnyway, model.SentAnywayEvent{UserID: m.SenderID, ConversationID: a.ConversationID, MessageID: m.ID})
	}
	return nil
}

// replay is CHA-9: the stored message, if it belongs to this conversation; another
// conversation's id is NOT_FOUND.
func (u *SendMessage) replay(ctx context.Context, m model.Message, a Access) (MessageView, error) {
	if m.ConversationID != a.ConversationID {
		return MessageView{}, model.ErrNotFound
	}
	return u.reader.message(ctx, m, a.Me.UserID, a.Other.LastReadMessageID), nil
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

// location is the object key and bucket of a file kept on the message for evidence; nil without
// a key.
func location(key, bucket string) (*string, *string) {
	if key == "" {
		return nil, nil
	}
	return &key, &bucket
}
