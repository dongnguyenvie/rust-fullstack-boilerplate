// Package memory keeps audit events in memory (tests, the OpenAPI dump).
package memory

import (
	"context"
	"slices"
	"sync"

	"api/component/audit"
)

// Writer stores events in order.
type Writer struct {
	mu     sync.Mutex
	events []audit.Event
}

var _ audit.Writer = (*Writer)(nil)

// New returns an empty writer.
func New() *Writer { return &Writer{} }

// Write implements audit.Writer.
func (w *Writer) Write(ctx context.Context, e audit.Event) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	w.events = append(w.events, e)
	return nil
}

// Events returns a copy of the written events.
func (w *Writer) Events() []audit.Event {
	w.mu.Lock()
	defer w.mu.Unlock()
	return slices.Clone(w.events)
}
