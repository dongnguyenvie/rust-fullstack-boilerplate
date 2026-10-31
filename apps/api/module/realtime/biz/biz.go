// Package biz is the realtime module's logic: the token a WebSocket upgrade offers, and the
// catalog of event types the modules push.
package biz

import (
	"sort"
	"strings"

	"api/module/realtime/model"
	"api/module/realtime/port"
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

// Catalog is every event type of the sources, sorted by type; a type declared twice keeps the
// first declaration.
func Catalog(sources []port.Source) []port.Event {
	seen := map[string]bool{}
	var out []port.Event
	for _, s := range sources {
		for _, e := range s.RealtimeEvents() {
			if !seen[e.Type] {
				seen[e.Type] = true
				out = append(out, e)
			}
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Type < out[j].Type })
	return out
}
