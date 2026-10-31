package biz

import (
	"strings"

	"api/module/realtime/model"
)

// TokenFromProtocols returns the access token offered in the Sec-WebSocket-Protocol header
// values (comma-separated, possibly over several headers), or "".
func TokenFromProtocols(values []string) string {
	for _, v := range values {
		for _, p := range strings.Split(v, ",") {
			if t, ok := strings.CutPrefix(strings.TrimSpace(p), model.TokenProtocolPrefix); ok && t != "" {
				return t
			}
		}
	}
	return ""
}
