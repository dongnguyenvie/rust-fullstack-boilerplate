package matches

import (
	matcheshttp "api/module/matches/transport/http"
	realtimeport "api/module/realtime/port"
)

// RealtimeEvents implements realtimeport.Source: match.created and match.removed (ENG-38).
func (m *Module) RealtimeEvents() []realtimeport.Event { return matcheshttp.RealtimeEvents() }
