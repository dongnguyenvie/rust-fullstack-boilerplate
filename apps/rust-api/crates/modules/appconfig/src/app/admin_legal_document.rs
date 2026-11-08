//! `adminLegalDocument` reads the same current document as the public `legalDocument` (Go
//! `biz.LegalDocument`), so it is [`UseCases::legal_document`].

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "covered over HTTP and SQL by crates/app/tests/admin_http.rs: http: adminLegalDocument answers a moderator 403 PERMISSION_REQUIRED and an admin the document with the English fallback"]
    fn admin_legal_document_rbac() {}
}
