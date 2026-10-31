package swipes

import (
	discoveryport "api/module/discovery/port"
	"api/module/swipes/biz"
	"api/module/swipes/port"
)

// DiscoveryReads are the swipe reads of the discovery module: the likes a Boost brought (DIS-104).
func (m *Module) DiscoveryReads() *port.DiscoveryReads { return port.NewDiscoveryReads(m.store) }

// DeckLikers are the viewer's unswiped likers and super likers that order the deck (DIS-10, DIS-42).
func (m *Module) DeckLikers() discoveryport.LikerProvider { return biz.NewDeck(m.store, m.deps) }
