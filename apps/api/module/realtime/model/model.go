// Package model holds the constants of the realtime module.
package model

// Path is the WebSocket endpoint below /v1.
const Path = "/realtime"

// DocPath is the documented path (the API base path is /v1).
const DocPath = "/v1" + Path

// TokenProtocolPrefix marks the access token offered as a WebSocket subprotocol
// (`Sec-WebSocket-Protocol: heartflint.realtime.v1, bearer.<access token>`), for browsers, which
// cannot set an Authorization header on a WebSocket. The token is never read from the query
// string (ENG-37). The server answers with the realtime.Subprotocol of component/realtime.
const TokenProtocolPrefix = "bearer."
