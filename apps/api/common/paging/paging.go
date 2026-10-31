// Package paging is the cursor (keyset) page of every list: input `first` + `after`, output
// `{ data, pageInfo }` with the pageInfo fields of the GraphQL pages it replaces.
package paging

import (
	"encoding/base64"
	"encoding/json"

	"api/common/apperror"
)

// Limits of `first`.
const (
	DefaultFirst = 20
	MaxFirst     = 100
)

// Input is embedded in the input struct of a paged operation (query parameters).
type Input struct {
	First int    `query:"first" minimum:"1" maximum:"100" default:"20" doc:"Page size"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

// Size is First within its limits.
func (in Input) Size() int {
	switch {
	case in.First <= 0:
		return DefaultFirst
	case in.First > MaxFirst:
		return MaxFirst
	default:
		return in.First
	}
}

// PageInfo is the cursor state of a page.
type PageInfo struct {
	HasNextPage     bool    `json:"hasNextPage"`
	HasPreviousPage bool    `json:"hasPreviousPage"`
	StartCursor     *string `json:"startCursor"`
	EndCursor       *string `json:"endCursor"`
}

// Page is the body of a paged operation.
type Page[T any] struct {
	Data     []T      `json:"data"`
	PageInfo PageInfo `json:"pageInfo"`
}

// Encode turns a keyset payload into an opaque cursor (base64url JSON). Clients never parse it.
func Encode(payload any) (string, error) {
	raw, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(raw), nil
}

// Decode reads a cursor into dst or refuses with INVALID_CURSOR.
func Decode(cursor string, dst any) error {
	raw, err := base64.RawURLEncoding.DecodeString(cursor)
	if err == nil {
		err = json.Unmarshal(raw, dst)
	}
	if err != nil {
		return apperror.BadRequest(apperror.CodeInvalidCursor, "")
	}
	return nil
}

// Build makes a page from rows fetched with limit `size + 1`: the extra row, if any, is dropped and
// sets hasNextPage. cursorOf gives the keyset payload of a row.
func Build[T any](rows []T, in Input, cursorOf func(T) any) (Page[T], error) {
	size := in.Size()
	hasNext := len(rows) > size
	if hasNext {
		rows = rows[:size]
	}
	if rows == nil {
		rows = []T{}
	}
	page := Page[T]{Data: rows, PageInfo: PageInfo{HasNextPage: hasNext, HasPreviousPage: in.After != ""}}
	if len(rows) > 0 {
		start, err := Encode(cursorOf(rows[0]))
		if err != nil {
			return page, err
		}
		end, err := Encode(cursorOf(rows[len(rows)-1]))
		if err != nil {
			return page, err
		}
		page.PageInfo.StartCursor, page.PageInfo.EndCursor = &start, &end
	}
	return page, nil
}
