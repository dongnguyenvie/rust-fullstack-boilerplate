// Package problem renders errors as RFC 9457 application/problem+json with a `code` member, for
// huma operations (Install) and for plain Gin handlers (Write).
package problem

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/common/apperror"
	"api/common/reqctx"
)

// ContentType of every error response.
const ContentType = "application/problem+json"

// Problem is the error body of every operation.
type Problem struct {
	Type      string                `json:"type,omitempty" doc:"A URI reference for the problem type" default:"about:blank"`
	Title     string                `json:"title" doc:"HTTP status text"`
	Status    int                   `json:"status" doc:"HTTP status code"`
	Code      string                `json:"code" doc:"Stable error code (packages/core ErrorCode); clients branch on it" example:"NOT_FOUND"`
	Detail    string                `json:"detail,omitempty" doc:"Human-readable explanation, never parsed by clients"`
	RequestID string                `json:"requestId,omitempty" doc:"Request id, also in the X-Request-Id header"`
	Errors    []apperror.FieldError `json:"errors,omitempty" doc:"Per-field details (validation)"`
	Extra     map[string]any        `json:"extra,omitempty" doc:"Code-specific members (retryAfterSeconds, purgeAt, ...)"`
	cause     error
}

func (p *Problem) Error() string { return p.Code + ": " + p.Detail }

// GetStatus is read by huma.
func (p *Problem) GetStatus() int { return p.Status }

// ContentType makes huma send application/problem+json.
func (p *Problem) ContentType(string) string { return ContentType }

// Unwrap exposes the internal cause for logging.
func (p *Problem) Unwrap() error { return p.cause }

// From converts any error into a Problem; unknown errors become INTERNAL and are logged.
func From(ctx context.Context, log *slog.Logger, err error) *Problem {
	e := apperror.From(err)
	if e.Status >= http.StatusInternalServerError && log != nil {
		log.ErrorContext(ctx, "request failed", "err", err, "requestId", reqctx.RequestID(ctx))
	}
	return &Problem{
		Title:     http.StatusText(e.Status),
		Status:    e.Status,
		Code:      e.Code,
		Detail:    e.Message,
		RequestID: reqctx.RequestID(ctx),
		Errors:    e.Details,
		Extra:     e.Extra,
		cause:     err,
	}
}

// statusCode is the code of an error huma raises itself (validation, negotiation, body size).
func statusCode(status int) string {
	switch status {
	case http.StatusBadRequest:
		return apperror.CodeBadRequest
	case http.StatusUnprocessableEntity:
		return apperror.CodeValidationFailed
	case http.StatusUnauthorized:
		return apperror.CodeUnauthenticated
	case http.StatusForbidden:
		return apperror.CodeForbidden
	case http.StatusNotFound:
		return apperror.CodeNotFound
	case http.StatusMethodNotAllowed:
		return apperror.CodeMethodNotAllowed
	case http.StatusNotAcceptable:
		return apperror.CodeNotAcceptable
	case http.StatusRequestEntityTooLarge:
		return apperror.CodePayloadTooLarge
	case http.StatusUnsupportedMediaType:
		return apperror.CodeUnsupportedMediaType
	case http.StatusTooManyRequests:
		return apperror.CodeRateLimited
	default:
		return apperror.CodeInternal
	}
}

// Install replaces huma's error constructor so every error it writes is a Problem: an
// *apperror.Error returned by a handler keeps its code; huma's own errors get the transport code;
// anything else is INTERNAL with the cause logged.
func Install(log *slog.Logger) {
	huma.NewErrorWithContext = func(hctx huma.Context, status int, msg string, errs ...error) huma.StatusError {
		ctx := context.Background()
		if hctx != nil {
			ctx = hctx.Context()
			if p := timedOut(hctx, log, status, errs); p != nil {
				return p
			}
		}
		for _, err := range errs {
			var e *apperror.Error
			if errors.As(err, &e) {
				return From(ctx, log, e)
			}
		}
		if status >= http.StatusInternalServerError {
			return From(ctx, log, errors.Join(append([]error{errors.New(msg)}, errs...)...))
		}
		e := apperror.New(status, statusCode(status), msg)
		for _, err := range errs {
			if err == nil {
				continue
			}
			var d huma.ErrorDetailer
			if errors.As(err, &d) {
				hd := d.ErrorDetail()
				e.Details = append(e.Details, apperror.FieldError{Message: hd.Message, Location: hd.Location, Value: hd.Value})
			} else {
				e.Details = append(e.Details, apperror.FieldError{Message: err.Error()})
			}
		}
		return From(ctx, log, e)
	}
	huma.NewError = func(status int, msg string, errs ...error) huma.StatusError {
		return huma.NewErrorWithContext(nil, status, msg, errs...)
	}
}

// Write sends err as a problem from a Gin handler or middleware and aborts the chain.
func Write(c *gin.Context, log *slog.Logger, err error) {
	p := From(c.Request.Context(), log, err)
	c.Header("Content-Type", ContentType)
	c.AbortWithStatusJSON(p.Status, p)
}

// timedOut answers 503 TEMPORARILY_UNAVAILABLE, logged at WARN with the operationId, for a server
// error of an operation whose request deadline (middleware.RequestTimeout) has passed (ENG-575); a
// 4xx answer stays as it is. It is nil when the deadline has not passed.
func timedOut(hctx huma.Context, log *slog.Logger, status int, errs []error) *Problem {
	ctx := hctx.Context()
	if !errors.Is(ctx.Err(), context.DeadlineExceeded) {
		return nil
	}
	for _, err := range errs {
		var e *apperror.Error
		if errors.As(err, &e) {
			status = e.Status
			break
		}
	}
	if status < http.StatusInternalServerError {
		return nil
	}
	cause := errors.Join(errs...)
	if log != nil {
		opID := ""
		if op := hctx.Operation(); op != nil {
			opID = op.OperationID
		}
		log.WarnContext(ctx, "request timed out", "operationId", opID, "requestId", reqctx.RequestID(ctx), "err", cause)
	}
	return From(ctx, nil, apperror.New(http.StatusServiceUnavailable, apperror.CodeTemporarilyUnavailable, "request timed out").Wrap(cause))
}
