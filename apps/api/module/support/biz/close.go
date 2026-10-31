package biz

import (
	"context"
	"strings"
	"unicode/utf8"

	"api/common/apperror"
	"api/component/audit"
	"api/internal/enum"
	"api/module/support/model"
)

type closeStore interface {
	// Close moves an OPEN request to CLOSED and reports whether this call did it.
	Close(ctx context.Context, id, actorID string, note *string) (bool, error)
}

// CloseInput closes a request, optionally mailing the requester a note.
type CloseInput struct {
	ID            string
	Note          string
	ReplyToMember bool
}

// Close closes a request (APP-20) and audits it. A reply needs a note and a recipient.
func (s *Service) Close(ctx context.Context, actorID string, in CloseInput, meta Meta) (Row, error) {
	existing, ok, err := s.store.Find(ctx, in.ID)
	if err != nil {
		return Row{}, err
	}
	if !ok {
		return Row{}, model.ErrNotFound
	}
	if existing.Status == enum.SupportRequestStatusClosed {
		return Row{}, model.ErrAlreadyClosed
	}
	note := strings.TrimSpace(in.Note)
	if utf8.RuneCountInString(note) > model.NoteMax {
		return Row{}, apperror.BadRequest(apperror.CodeValidationFailed, "note is too long")
	}
	var replyTo string
	if in.ReplyToMember {
		if note == "" {
			return Row{}, model.ErrNoteRequired
		}
		if existing.Email != nil {
			replyTo = *existing.Email
		} else if m := s.member(ctx, existing); m.Email != nil {
			replyTo = *m.Email
		}
		if replyTo == "" {
			return Row{}, model.ErrNoRecipient
		}
	}
	var notePtr *string
	if note != "" {
		notePtr = &note
	}
	won, err := s.store.Close(ctx, in.ID, actorID, notePtr)
	if err != nil {
		return Row{}, err
	}
	if !won {
		return Row{}, model.ErrAlreadyClosed
	}
	_ = s.audit.Write(ctx, audit.Event{
		ActorID: actorID, Action: model.AuditActionClose, EntityType: model.AuditEntitySupportRequest, EntityID: in.ID,
		BeforeState: map[string]string{"status": string(existing.Status)},
		AfterState:  map[string]string{"status": string(enum.SupportRequestStatusClosed)},
		ActorIP:     meta.IP, UserAgent: meta.UserAgent,
	})
	if replyTo != "" {
		s.mails.Reply(ctx, replyTo, note, existing.Message, existing.Locale)
	}
	return s.Get(ctx, in.ID)
}
