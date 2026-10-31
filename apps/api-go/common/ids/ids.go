// Package ids makes row ids: UUID v7 (time-sortable), the format of Prisma's `uuid(7)` ids, so
// ordering by id is chronological and an id is a stable keyset cursor.
package ids

import "github.com/google/uuid"

// New returns a new UUID v7 string.
func New() string {
	return uuid.Must(uuid.NewV7()).String()
}

// Valid reports whether s is a UUID.
func Valid(s string) bool {
	_, err := uuid.Parse(s)
	return err == nil
}
