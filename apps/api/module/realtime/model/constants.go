// Package model holds the constants and the session event of the realtime module.
package model

// Lane is the queue lane of this module's listeners (ENG-476).
const Lane = "realtime"

// Path is the WebSocket endpoint below /v1.
const Path = "/realtime"

// DocPath is the documented path (the API base path is /v1).
const DocPath = "/v1" + Path

// TokenProtocolPrefix marks the access token offered as a WebSocket subprotocol
// (`Sec-WebSocket-Protocol: heartflint.realtime.v1, bearer.<access token>`), for browsers, which
// cannot set an Authorization header on a WebSocket. The token is never read from the query
// string (ENG-37). The server answers with the realtime.Subprotocol of component/realtime.
const TokenProtocolPrefix = "bearer."

// SessionEndedReason is the close reason of a socket whose session ended.
const SessionEndedReason = "session ended"

// Moderation action types that end a session (the action of moderation.action-taken).
const (
	ActionSuspend = "SUSPEND"
	ActionBan     = "BAN"
)
