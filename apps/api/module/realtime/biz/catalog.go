package biz

import (
	"sort"

	"api/module/realtime/port"
)

// Catalog is every event type of the sources, sorted by component name; a type declared twice
// keeps the first declaration.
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
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}
