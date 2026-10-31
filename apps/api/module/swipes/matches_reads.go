package swipes

import "api/module/swipes/port"

// MatchesReads are the swipe reads of the matches module: the reverse like and the likers of
// likes-you (MAT-1, MAT-25).
func (m *Module) MatchesReads() *port.MatchesReads { return port.NewMatchesReads(m.store) }
