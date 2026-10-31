package model

import (
	"database/sql/driver"
	"fmt"
	"strconv"
	"strings"
)

// Ints is a Postgres INTEGER[] column.
type Ints []int

// Value implements driver.Valuer.
func (a Ints) Value() (driver.Value, error) {
	parts := make([]string, len(a))
	for i, v := range a {
		parts[i] = strconv.Itoa(v)
	}
	return "{" + strings.Join(parts, ",") + "}", nil
}

// Scan implements sql.Scanner.
func (a *Ints) Scan(src any) error {
	var s string
	switch v := src.(type) {
	case nil:
		*a = Ints{}
		return nil
	case string:
		s = v
	case []byte:
		s = string(v)
	default:
		return fmt.Errorf("ints: cannot scan %T", src)
	}
	s = strings.Trim(s, "{}")
	out := Ints{}
	if s != "" {
		for _, p := range strings.Split(s, ",") {
			n, err := strconv.Atoi(strings.TrimSpace(p))
			if err != nil {
				return fmt.Errorf("ints: %w", err)
			}
			out = append(out, n)
		}
	}
	*a = out
	return nil
}
