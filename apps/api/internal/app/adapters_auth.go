package app

import (
	"context"
	"time"

	usersport "api/module/users/port"
)

// authLate holds the reads of the module built after auth: users takes auth's Accounts, so auth
// gets the users reads once users is built, and every call happens after startup. The users row is
// a batch-free read of one member through the users port (ENG-567).
type authLate struct{ members usersport.AuthReads }

// authMembers gives auth the users row (sign-in, the member token check).
type authMembers struct{ late *authLate }

func (m authMembers) Find(ctx context.Context, id string) (*usersport.AuthMember, error) {
	return m.late.members.Find(ctx, id)
}

func (m authMembers) Create(ctx context.Context, member usersport.AuthMember) error {
	return m.late.members.Create(ctx, member)
}

func (m authMembers) SetName(ctx context.Context, id, name string) error {
	return m.late.members.SetName(ctx, id, name)
}

func (m authMembers) TouchLastActive(ctx context.Context, id string, now time.Time, throttle time.Duration) error {
	return m.late.members.TouchLastActive(ctx, id, now, throttle)
}
