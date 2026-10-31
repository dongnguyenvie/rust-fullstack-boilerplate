package app

import (
	"fmt"
	"reflect"
	"strings"
)

// provide checks a module's Providers at boot and returns it (ENG-571): a forgotten field
// compiles, so a nil interface, pointer, func, map or channel field, or a nil entry of a list of
// providers, stops the boot (and cmd/openapi) naming the module and the field. A provider not
// merged yet is a no-op in noop.go, never nil (ENG-570).
//
//	mt := matches.New(d, provide("matches", matches.Providers{Profiles: pr.Port(), …}))
func provide[P any](module string, p P) P {
	if missing := nilFields(reflect.ValueOf(p)); len(missing) > 0 {
		panic(fmt.Sprintf("module %s: Providers.%s is nil: wire it in internal/app/modules.go (a no-op in noop.go until the provider is merged, ENG-570, ENG-571)",
			module, strings.Join(missing, ", Providers.")))
	}
	return p
}

// nilFields are the names of v's fields that hold no provider; v is a struct.
func nilFields(v reflect.Value) []string {
	if v.Kind() != reflect.Struct {
		panic(fmt.Sprintf("provide: %s is not a Providers struct", v.Type()))
	}
	var out []string
	for i := range v.NumField() {
		name := v.Type().Field(i).Name
		f := v.Field(i)
		if f.Kind() == reflect.Slice {
			for j := range f.Len() {
				if isNil(f.Index(j)) {
					out = append(out, fmt.Sprintf("%s[%d]", name, j))
				}
			}
			continue
		}
		if isNil(f) {
			out = append(out, name)
		}
	}
	return out
}

// isNil reports a nil value, including an interface holding a nil pointer.
func isNil(v reflect.Value) bool {
	switch v.Kind() {
	case reflect.Interface:
		return v.IsNil() || isNil(v.Elem())
	case reflect.Pointer, reflect.Func, reflect.Map, reflect.Chan:
		return v.IsNil()
	default:
		return false
	}
}
