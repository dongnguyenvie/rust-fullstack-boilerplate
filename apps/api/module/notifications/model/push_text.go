package model

import (
	"fmt"
	"strings"

	"api/internal/enum"
)

// PushText is the title and body of a push.
type PushText struct{ Title, Body string }

type localeStrings struct {
	newMatchTitle, photo, superLikeTitle, superLikeBody, matchExpiringTitle string
	incomingCall, missedCall, someone                                       string
	verifiedTitle, verifiedBody, notVerifiedTitle, notVerifiedBody          string
	newMatchBody, messagesBody, matchExpiringBody                           func(string) string
}

var pushStrings = map[string]localeStrings{
	"en": {
		newMatchTitle: "It's a match!", photo: "📷 Photo", superLikeTitle: "Someone super liked you!",
		superLikeBody: "Open Boilerplate to see.", matchExpiringTitle: "Your match is expiring",
		incomingCall: "Incoming video call", missedCall: "Missed video call", someone: "Someone",
		verifiedTitle: "You're verified!", verifiedBody: "Your profile now shows the verified badge.",
		notVerifiedTitle: "We couldn't verify you", notVerifiedBody: "Open Boilerplate to see why and try again.",
		newMatchBody:      func(n string) string { return "You and " + n + " liked each other." },
		messagesBody:      func(c string) string { return "Sent " + c + " messages" },
		matchExpiringBody: func(n string) string { return "Say hi to " + n + " before your match ends." },
	},
	"vi": {
		newMatchTitle: "Bạn có một match mới!", photo: "📷 Ảnh", superLikeTitle: "Có người vừa Super Like bạn!",
		superLikeBody: "Mở Boilerplate để xem.", matchExpiringTitle: "Match của bạn sắp hết hạn",
		incomingCall: "Cuộc gọi video đến", missedCall: "Cuộc gọi video nhỡ", someone: "Ai đó",
		verifiedTitle: "Bạn đã được xác minh!", verifiedBody: "Hồ sơ của bạn giờ có huy hiệu đã xác minh.",
		notVerifiedTitle: "Chưa thể xác minh bạn", notVerifiedBody: "Mở Boilerplate để xem lý do và thử lại.",
		newMatchBody:      func(n string) string { return "Bạn và " + n + " đã thích nhau." },
		messagesBody:      func(c string) string { return "Đã gửi " + c + " tin nhắn" },
		matchExpiringBody: func(n string) string { return "Hãy chào " + n + " trước khi match kết thúc." },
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
	Name     string
	Text     string
	Count    int
	Approved bool
}

// PushTextFor builds the localized title and body (NTF-3: Count above 1 is the collapsed form; the
// super like text never carries a name, DIS-42).
func PushTextFor(t enum.NotificationType, locale string, in PushTextInput) PushText {
	s := pushStrings[NormalizeLocale(locale)]
	name := strings.TrimSpace(in.Name)
	if name == "" {
		name = s.someone
	}
	switch t {
	case enum.NotificationTypeNewMatch:
		return PushText{s.newMatchTitle, s.newMatchBody(name)}
	case enum.NotificationTypeNewMessage:
		if in.Count > 1 {
			return PushText{name, s.messagesBody(fmt.Sprint(in.Count))}
		}
		if body := strings.TrimSpace(in.Text); body != "" {
			return PushText{name, body}
		}
		return PushText{name, s.photo}
	case enum.NotificationTypeSuperLike:
		return PushText{s.superLikeTitle, s.superLikeBody}
	case enum.NotificationTypeMatchExpiring:
		return PushText{s.matchExpiringTitle, s.matchExpiringBody(name)}
	case enum.NotificationTypeIncomingCall:
		return PushText{name, s.incomingCall}
	case enum.NotificationTypeMissedCall:
		return PushText{name, s.missedCall}
	case enum.NotificationTypeVerificationDecided:
		if in.Approved {
			return PushText{s.verifiedTitle, s.verifiedBody}
		}
		return PushText{s.notVerifiedTitle, s.notVerifiedBody}
	}
	return PushText{}
}

// DeepLink is the app target of a push (NTF-16, NTF-18).
func DeepLink(t enum.NotificationType, matchID, conversationID, callID string) string {
	const scheme = "boilerplate://"
	switch t {
	case enum.NotificationTypeNewMatch, enum.NotificationTypeMatchExpiring:
		return scheme + "matches/" + matchID
	case enum.NotificationTypeIncomingCall:
		return scheme + "calls/" + callID
	case enum.NotificationTypeNewMessage, enum.NotificationTypeMissedCall:
		return scheme + "chats/" + conversationID
	case enum.NotificationTypeVerificationDecided:
		return scheme + "verification"
	}
	return scheme + "discover"
}
