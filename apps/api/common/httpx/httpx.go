// Package httpx is what every module's transport/http builds its huma handlers from (ENG-355):
// the output wrapper, the result-and-error adapter and the member principal. No module keeps its
// own copy (ENG-350).
package httpx

import (
	"context"

	"api/common/apperror"
	"api/common/reqctx"
)

// Output is the huma output of an operation whose response is the body T.
type Output[T any] struct{ Body T }

// Wrap turns a use case's result and error into the operation's output: the error as is, or the
// result as the body.
func Wrap[T any](v T, err error) (*Output[T], error) {
	if err != nil {
		return nil, err
	}
	return &Output[T]{Body: v}, nil
}

// MemberID is the signed-in member of the request (set by middleware.Guards.MemberAuth, ENG-67),
// or UNAUTHENTICATED.
func MemberID(ctx context.Context) (string, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return "", apperror.Unauthenticated("member sign-in required")
	}
	return m.UserID, nil
}
