package http

import (
	"reflect"

	"github.com/danielgtaylor/huma/v2"

	"api/module/appconfig/model"
)

// Opt is a field of a partial update: absent leaves the value, null clears it.
type Opt[T any] struct{ model.Patch[T] }

// Schema describes the field as T or null.
func (Opt[T]) Schema(r huma.Registry) *huma.Schema {
	s := *huma.SchemaFromType(r, reflect.TypeFor[T]())
	s.Nullable = true
	return &s
}
