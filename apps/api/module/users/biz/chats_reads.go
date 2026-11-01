package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// ChatsReadsStore is what the chats reads need from storage.
type ChatsReadsStore interface {
	// FindUsers returns the users among ids (one query).
	FindUsers(ctx context.Context, ids []string) ([]model.User, error)
}

var _ port.ChatsReads = (*ChatsReads)(nil)

// ChatsReads answers the chats module's member reads (CHA-28, CHA-52, CHA-105).
type ChatsReads struct{ store ChatsReadsStore }

// NewChatsReads returns the reads.
func NewChatsReads(store ChatsReadsStore, _ Deps) *ChatsReads { return &ChatsReads{store: store} }

// ChatMembers implements port.ChatsReads.
func (u *ChatsReads) ChatMembers(ctx context.Context, ids []string) (map[string]port.ChatMember, error) {
	out := map[string]port.ChatMember{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := u.store.FindUsers(ctx, ids)
	for _, m := range rows {
		out[m.ID] = port.ChatMember{Status: enum.MemberStatus(m.Status), FirstName: m.FirstName, Locale: m.Locale}
	}
	return out, err
}
