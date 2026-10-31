// Package apperror is the one error type a client sees: an HTTP status, a code from codes.go and
// a message. The HTTP layer turns it into application/problem+json (common/apperror/problem).
package apperror

import (
	"errors"
	"fmt"
	"net/http"
)

// Error is a client-visible refusal. Code is one of the constants of codes.go. It has no
// GetStatus on purpose: huma hands it to problem.Install, which renders the problem body.
type Error struct {
	Status  int
	Code    string
	Message string
	// Details are optional per-field explanations (e.g. validation).
	Details []FieldError
	// Extra are code-specific members a client reads (retryAfterSeconds, purgeAt, ...), keys camelCase.
	Extra map[string]any
	cause error
}

// FieldError explains one failing field or value.
type FieldError struct {
	Message  string `json:"message,omitempty"`
	Location string `json:"location,omitempty"`
	Value    any    `json:"value,omitempty"`
}

// New builds an error; an empty message defaults to the code.
func New(status int, code, message string) *Error {
	if message == "" {
		message = code
	}
	return &Error{Status: status, Code: code, Message: message}
}

// Wrap returns e with the internal cause attached (logged, never sent to the client).
func (e *Error) Wrap(cause error) *Error {
	c := *e
	c.cause = cause
	return &c
}

// WithDetails returns e with details attached.
func (e *Error) WithDetails(details ...FieldError) *Error {
	c := *e
	c.Details = append(append([]FieldError(nil), e.Details...), details...)
	return &c
}

// WithExtra returns e with the member key set in Extra.
func (e *Error) WithExtra(key string, value any) *Error {
	c := *e
	c.Extra = make(map[string]any, len(e.Extra)+1)
	for k, v := range e.Extra {
		c.Extra[k] = v
	}
	c.Extra[key] = value
	return &c
}

func (e *Error) Error() string {
	if e.cause != nil {
		return fmt.Sprintf("%s: %s: %v", e.Code, e.Message, e.cause)
	}
	return e.Code + ": " + e.Message
}

// Unwrap exposes the cause to errors.Is / errors.As.
func (e *Error) Unwrap() error { return e.cause }

// Is matches another *Error by code, so errors.Is(err, model.ErrNotFound) works on wrapped copies.
func (e *Error) Is(target error) bool {
	var t *Error
	if errors.As(target, &t) {
		return t.Code == e.Code && t.Status == e.Status
	}
	return false
}

// From returns the *Error inside err, or an INTERNAL error wrapping it.
func From(err error) *Error {
	var e *Error
	if errors.As(err, &e) {
		return e
	}
	return Internal(err)
}

// Internal is the response of every unexpected error: the cause is logged, never returned.
func Internal(cause error) *Error {
	return New(http.StatusInternalServerError, CodeInternal, "internal error").Wrap(cause)
}

// Shorthands for the generic refusals.

// NotFound is 404 NOT_FOUND.
func NotFound(message string) *Error { return New(http.StatusNotFound, CodeNotFound, message) }

// BadRequest is 400 with the given code.
func BadRequest(code, message string) *Error { return New(http.StatusBadRequest, code, message) }

// Unauthenticated is 401 UNAUTHENTICATED.
func Unauthenticated(message string) *Error {
	return New(http.StatusUnauthorized, CodeUnauthenticated, message)
}

// Forbidden is 403 with the given code.
func Forbidden(code, message string) *Error { return New(http.StatusForbidden, code, message) }

// Conflict is 409 with the given code.
func Conflict(code, message string) *Error { return New(http.StatusConflict, code, message) }

// RateLimited is 429 RATE_LIMITED.
func RateLimited() *Error { return New(http.StatusTooManyRequests, CodeRateLimited, "") }
