// Package hasher hashes passwords. Implementations live in sub-packages (argon2id/).
package hasher

// Hasher hashes and verifies passwords; Verify runs in constant time for a given hash.
type Hasher interface {
	Hash(password string) (string, error)
	Verify(password, encoded string) (bool, error)
}
