package model

import "encoding/json"

// Patch is a field of a partial update: absent leaves the value, null clears it.
type Patch[T any] struct {
	Set   bool
	Value *T
}

// UnmarshalJSON records that the field was present.
func (p *Patch[T]) UnmarshalJSON(b []byte) error {
	p.Set = true
	if string(b) == "null" {
		p.Value = nil
		return nil
	}
	var v T
	if err := json.Unmarshal(b, &v); err != nil {
		return err
	}
	p.Value = &v
	return nil
}
