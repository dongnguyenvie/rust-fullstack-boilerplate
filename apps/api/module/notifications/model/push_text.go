package model

import (
	"fmt"
	"strings"

	"api/internal/enum"
)

// PushText is the title and body of a push.
type PushText struct{ Title, Body string }

type localeStrings struct {
	photo, someone string
	messagesBody   func(string) string
}

var pushStrings = map[string]localeStrings{
	"en": {
		photo: "📷 Photo", someone: "Someone",
		messagesBody: func(c string) string { return "Sent " + c + " messages" },
	},
	"vi": {
		photo: "📷 Ảnh", someone: "Ai đó",
		messagesBody: func(c string) string { return "Đã gửi " + c + " tin nhắn" },
	},
}

// NormalizeLocale is "vi" or "en".
func NormalizeLocale(l string) string {
	if l == "vi" {
		return "vi"
	}
	return "en"
}

// PushTextInput is what a push text may mention.
type PushTextInput struct {
	Name  string
	Text  string
	Count int
}

// PushTextFor builds the localized title and body (NTF-3: Count above 1 is the collapsed form).
func PushTextFor(t enum.NotificationType, locale string, in PushTextInput) PushText {
	s := pushStrings[NormalizeLocale(locale)]
	name := strings.TrimSpace(in.Name)
	if name == "" {
		name = s.someone
	}
	switch t {
	case enum.NotificationTypeNewMessage:
		if in.Count > 1 {
			return PushText{name, s.messagesBody(fmt.Sprint(in.Count))}
		}
		if body := strings.TrimSpace(in.Text); body != "" {
			return PushText{name, body}
		}
		return PushText{name, s.photo}
	}
	return PushText{}
}

// DeepLink is the app target of a push (NTF-16, NTF-18).
func DeepLink(t enum.NotificationType, conversationID string) string {
	const scheme = "boilerplate://"
	if t == enum.NotificationTypeNewMessage {
		return scheme + "chats/" + conversationID
	}
	return scheme + "chats"
}
