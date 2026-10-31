package biz

import (
	"context"

	"api/module/users/port"
)

// NotificationsReadsStore is what the notifications reads need from storage.
type NotificationsReadsStore interface {
	MailMembers(ctx context.Context, ids []string) ([]port.MailMember, error)
	MailMemberIDByEmail(ctx context.Context, email string) (string, bool, error)
	MailAudience(ctx context.Context, q port.MailAudienceQuery, afterID string, limit int) ([]port.MailAudienceMember, error)
}

var _ port.NotificationsReads = (*NotificationsReads)(nil)

// NotificationsReads answers the notifications module's member reads (MKT-8..10, MKT-18, NTF-7).
type NotificationsReads struct{ store NotificationsReadsStore }

// NewNotificationsReads returns the reads.
func NewNotificationsReads(store NotificationsReadsStore, _ Deps) *NotificationsReads {
	return &NotificationsReads{store: store}
}

// MailMembers implements port.NotificationsReads.
func (u *NotificationsReads) MailMembers(ctx context.Context, ids []string) (map[string]port.MailMember, error) {
	out := map[string]port.MailMember{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := u.store.MailMembers(ctx, ids)
	for _, m := range rows {
		out[m.ID] = m
	}
	return out, err
}

// MailMemberIDByEmail implements port.NotificationsReads.
func (u *NotificationsReads) MailMemberIDByEmail(ctx context.Context, email string) (string, bool, error) {
	return u.store.MailMemberIDByEmail(ctx, email)
}

// MailAudience implements port.NotificationsReads.
func (u *NotificationsReads) MailAudience(ctx context.Context, q port.MailAudienceQuery, afterID string, limit int) ([]port.MailAudienceMember, error) {
	return u.store.MailAudience(ctx, q, afterID, limit)
}
