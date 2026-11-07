//! `rb_infra_security`: tokens, password hashing and field encryption (RB-1 Design, Go
//! `component/{tokenprovider,hasher,crypto}`).
//!
//! Every primitive is byte-compatible with the Go API, which shares the database during the port
//! (RB-1 Design, *Schema*): a token, hash or ciphertext made by one API verifies / decrypts in the
//! other.
//!
//! - [`token`]: [`TokenProvider`] and the RS256 [`JwtProvider`] (claims and lifetimes of Go).
//! - [`hasher`]: [`Hasher`] and [`Argon2idHasher`] (PHC `$argon2id$v=19$m=65536,t=3,p=4$...`).
//! - [`crypto`]: [`Cipher`] and [`AesGcmCipher`] (`base64(iv):base64(tag):base64(ciphertext)`),
//!   plus the HMAC / SHA-256 helpers.
//! - [`keys`]: a throwaway RS256 pair for outside production.

pub mod crypto;
pub mod hasher;
pub mod keys;
pub mod token;

pub use crypto::{AesGcmCipher, Cipher, CryptoError, equal_hex, hmac_sha256_hex, sha256_hex};
pub use hasher::{Argon2idHasher, Hasher, HasherError, Params};
pub use keys::{KeyPair, generate_key_pair};
pub use token::{
    AUDIENCE_ADMIN, AUDIENCE_MEMBER, Claims, JwtProvider, Token, TokenError, TokenProvider,
};

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: a token signed by Go (RS256, iss=api, aud array, sid) parses in Rust and back"]
    fn jwt_interoperates_with_go() {}

    #[test]
    #[ignore = "test ticket: wrong audience, wrong issuer, bad signature and alg=none are Invalid; past exp is Expired"]
    fn jwt_rejects_invalid_tokens() {}

    #[test]
    #[ignore = "test ticket: a verify-only provider parses and refuses to issue"]
    fn jwt_verify_only() {}

    #[test]
    #[ignore = "test ticket: an argon2id hash made by Go / node-argon2 verifies; Rust hashes verify in Go"]
    fn argon2id_interoperates_with_go() {}

    #[test]
    #[ignore = "test ticket: malformed PHC strings are Malformed, a wrong password is Ok(false)"]
    fn argon2id_malformed_and_wrong_password() {}

    #[test]
    #[ignore = "test ticket: a ciphertext made by Go / NestJS decrypts; Rust output decrypts in Go"]
    fn aes_gcm_interoperates_with_go() {}

    #[test]
    #[ignore = "test ticket: no key refuses with NoKey; a tampered or malformed value is Malformed / Decryption"]
    fn aes_gcm_errors() {}

    #[test]
    #[ignore = "test ticket: hmac_sha256_hex and sha256_hex match the Go hex digests"]
    fn digests_match_go() {}
}
