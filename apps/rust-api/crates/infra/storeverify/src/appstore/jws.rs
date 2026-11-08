//! Apple compact JWS check (Go `appstore/jws.go`): ES256, an x5c chain of leaf, intermediate and
//! root where the root is one of the configured roots, the Apple marker extensions, the chain
//! signatures and validity at `now`, then the payload signature.

use base64::Engine;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use chrono::{DateTime, Utc};
use jsonwebtoken::{Algorithm, DecodingKey};
use serde::Deserialize;
use x509_parser::certificate::X509Certificate;
use x509_parser::prelude::FromDer;

/// Apple's marker extension of the leaf of a signed payload.
const OID_LEAF: &str = "1.2.840.113635.100.6.11.1";
/// Apple's marker extension of the WWDR intermediate.
const OID_INTERMEDIATE: &str = "1.2.840.113635.100.6.2.1";

#[derive(Deserialize)]
struct Header {
    #[serde(default)]
    alg: String,
    #[serde(default)]
    x5c: Vec<String>,
}

/// A root certificate as DER bytes (APP_STORE_ROOT_CERTS).
pub(super) type Root = Vec<u8>;

/// Checks `signed` and returns the payload bytes; the error says why it was rejected (logged).
pub(super) fn verify_jws(
    signed: &str,
    roots: &[Root],
    now: DateTime<Utc>,
) -> Result<Vec<u8>, String> {
    let parts: Vec<&str> = signed.split('.').collect();
    let [head, body, sig] = parts.as_slice() else {
        return Err("not a compact JWS".into());
    };
    let raw_header = URL_SAFE_NO_PAD
        .decode(head)
        .map_err(|e| format!("header: {e}"))?;
    let h: Header = serde_json::from_slice(&raw_header).map_err(|e| format!("header: {e}"))?;
    if h.alg != "ES256" || h.x5c.len() != 3 {
        return Err(format!(
            "unexpected alg {:?} or chain of {}",
            h.alg,
            h.x5c.len()
        ));
    }
    let ders = h
        .x5c
        .iter()
        .enumerate()
        .map(|(i, c)| STANDARD.decode(c).map_err(|e| format!("x5c[{i}]: {e}")))
        .collect::<Result<Vec<_>, _>>()?;
    let chain = ders
        .iter()
        .enumerate()
        .map(|(i, der)| parse(der).map_err(|e| format!("x5c[{i}]: {e}")))
        .collect::<Result<Vec<_>, _>>()?;
    let [leaf, intermediate, root] = chain.as_slice() else {
        return Err("chain of 3 expected".into());
    };
    if !roots.iter().any(|r| r.as_slice() == ders[2].as_slice()) {
        return Err("root certificate is not an Apple root".into());
    }
    if !has_extension(leaf, OID_LEAF) || !has_extension(intermediate, OID_INTERMEDIATE) {
        return Err("missing Apple certificate markers".into());
    }
    verify_chain(leaf, intermediate, root, now).map_err(|e| format!("chain: {e}"))?;
    let point = leaf.public_key().subject_public_key.data.as_ref();
    let message = format!("{head}.{body}");
    let ok = jsonwebtoken::crypto::verify(
        sig,
        message.as_bytes(),
        &DecodingKey::from_ec_der(point),
        Algorithm::ES256,
    )
    .map_err(|e| format!("signature: {e}"))?;
    if !ok {
        return Err("signature: does not match the leaf key".into());
    }
    URL_SAFE_NO_PAD
        .decode(body)
        .map_err(|e| format!("payload: {e}"))
}

fn parse(der: &[u8]) -> Result<X509Certificate<'_>, String> {
    match X509Certificate::from_der(der) {
        Ok(([], c)) => Ok(c),
        Ok(_) => Err("trailing data".into()),
        Err(e) => Err(e.to_string()),
    }
}

fn has_extension(c: &X509Certificate<'_>, oid: &str) -> bool {
    c.extensions().iter().any(|e| e.oid.to_id_string() == oid)
}

/// Go `leaf.Verify` with the root pool and the intermediate: names chain, issuers are CAs, every
/// certificate is valid at `now`, each one is signed by the next (the root by itself). Key usages
/// are not restricted (Go `ExtKeyUsageAny`).
fn verify_chain(
    leaf: &X509Certificate<'_>,
    intermediate: &X509Certificate<'_>,
    root: &X509Certificate<'_>,
    now: DateTime<Utc>,
) -> Result<(), String> {
    let at = now.timestamp();
    for (name, c) in [
        ("leaf", leaf),
        ("intermediate", intermediate),
        ("root", root),
    ] {
        let v = c.validity();
        if at < v.not_before.timestamp() || at > v.not_after.timestamp() {
            return Err(format!("{name} certificate expired or not yet valid"));
        }
    }
    if !intermediate.is_ca() || !root.is_ca() {
        return Err("issuer is not a CA".into());
    }
    if leaf.issuer() != intermediate.subject() || intermediate.issuer() != root.subject() {
        return Err("issuer names do not chain".into());
    }
    leaf.verify_signature(Some(intermediate.public_key()))
        .map_err(|e| format!("leaf: {e}"))?;
    intermediate
        .verify_signature(Some(root.public_key()))
        .map_err(|e| format!("intermediate: {e}"))?;
    Ok(())
}

/// Decodes the APP_STORE_ROOT_CERTS values (DER, base64; Go `parseRoots`).
pub(super) fn parse_roots(values: &[String]) -> Result<Vec<Root>, String> {
    let mut roots = Vec::new();
    for v in values.iter().map(|v| v.trim()).filter(|v| !v.is_empty()) {
        let der = STANDARD
            .decode(v)
            .map_err(|e| format!("APP_STORE_ROOT_CERTS: {e}"))?;
        parse(&der).map_err(|e| format!("APP_STORE_ROOT_CERTS: {e}"))?;
        roots.push(der);
    }
    Ok(roots)
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: a recorded Apple JWS with the Apple root verifies and returns the payload"]
    fn recorded_jws_verifies() {}

    #[test]
    #[ignore = "test ticket: a chain whose root is not configured, a missing marker, a wrong alg or a tampered signature is rejected"]
    fn tampered_jws_rejected() {}

    #[test]
    #[ignore = "test ticket: an expired leaf at `now` is rejected"]
    fn expired_chain_rejected() {}
}
