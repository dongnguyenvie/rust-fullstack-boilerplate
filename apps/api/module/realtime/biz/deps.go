// Package biz is the realtime module's use cases: closing the sockets of a member whose session
// ended (ENG-37, D6), the token of a WebSocket upgrade and the catalog of the event types the
// modules push.
package biz

import componentrealtime "api/component/realtime"

// Deps are the components the use cases share.
type Deps struct {
	// Closer ends a member's sockets; nil when the hub is not the realtime component.
	Closer componentrealtime.Closer
	// SessionCloser ends the sockets of one session; nil when the hub is not the realtime component.
	SessionCloser componentrealtime.SessionCloser
}
