package biz

import usersport "api/module/users/port"

// ErrConflict is a unique violation (two first sign-ins raced): the identity of the storage, or
// the email or phone of the users module.
var ErrConflict = usersport.ErrConflict

// Members is the member row of the users module: sign-in reads it, creates it, names it; the token
// check stamps its last activity. The calls join the transaction ctx carries.
type Members interface {
	usersport.AuthReads
}
