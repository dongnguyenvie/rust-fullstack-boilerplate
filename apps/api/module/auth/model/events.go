package model

// Domain events (the outbox, ENG-91). Modules holding per-device data (push tokens, NTF-9) listen to the
// sign-outs; analytics listens to signedUp.
const (
	// TopicSignedOut is one device signed out or revoked by its owner.
	TopicSignedOut = "auth.signedOut"
	// TopicSignedOutEverywhere is sign out everywhere.
	TopicSignedOutEverywhere = "auth.signedOutEverywhere"
	// TopicSignedUp is a first sign-in that created the account (analytics `signed_up`).
	TopicSignedUp = "auth.signedUp"
)

// SignedOutEvent is the payload of TopicSignedOut.
type SignedOutEvent struct {
	UserID   string `json:"userId"`
	DeviceID string `json:"deviceId"`
	// SessionID is the session that ended; the realtime hub closes only its sockets (ENG-37).
	SessionID string `json:"sessionId"`
}

// SignedOutEverywhereEvent is the payload of TopicSignedOutEverywhere.
type SignedOutEverywhereEvent struct {
	UserID string `json:"userId"`
}

// SignedUpEvent is the payload of TopicSignedUp; Method is email, phone, google, apple or facebook.
type SignedUpEvent struct {
	UserID string `json:"userId"`
	Method string `json:"method"`
}
