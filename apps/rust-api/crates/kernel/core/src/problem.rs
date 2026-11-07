//! [`Problem`]: the `application/problem+json` body of every error response (ENG-585), the Go
//! `Problem` schema field for field. It has no HTTP framework dependency; `kernel/http` turns it
//! into a response.

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use crate::error::{AppError, FieldError};

/// Content type of every error response.
pub const CONTENT_TYPE: &str = "application/problem+json";

/// The error body: `{ type?, title, status, code, detail?, requestId?, errors?, extra? }`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Problem {
    /// A URI reference for the problem type (`about:blank` when absent).
    #[serde(rename = "type", default, skip_serializing_if = "Option::is_none")]
    pub type_: Option<String>,
    /// HTTP status text.
    pub title: String,
    /// HTTP status code.
    pub status: u16,
    /// Stable error code; clients branch on it.
    pub code: String,
    /// Human-readable explanation, never parsed by clients.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    /// Request id, also in the `X-Request-Id` header.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub request_id: Option<String>,
    /// Per-field details (validation).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub errors: Vec<FieldError>,
    /// Code-specific members (`retryAfterSeconds`, `purgeAt`…).
    #[serde(default, skip_serializing_if = "Map::is_empty")]
    pub extra: Map<String, Value>,
}

impl Problem {
    /// Renders `err` for the client: the cause stays out, the log message becomes `detail`.
    pub fn from_error(err: &AppError, request_id: Option<&str>) -> Self {
        Self {
            type_: None,
            title: status_text(err.status()).to_owned(),
            status: err.status(),
            code: err.code().to_owned(),
            detail: Some(err.message().to_owned()),
            request_id: request_id.filter(|id| !id.is_empty()).map(str::to_owned),
            errors: err.details().to_vec(),
            extra: err.extra().clone(),
        }
    }
}

/// The reason phrase of an HTTP status (`Go http.StatusText`), empty when unknown.
pub fn status_text(status: u16) -> &'static str {
    match status {
        400 => "Bad Request",
        401 => "Unauthorized",
        402 => "Payment Required",
        403 => "Forbidden",
        404 => "Not Found",
        405 => "Method Not Allowed",
        406 => "Not Acceptable",
        408 => "Request Timeout",
        409 => "Conflict",
        410 => "Gone",
        412 => "Precondition Failed",
        413 => "Request Entity Too Large",
        415 => "Unsupported Media Type",
        422 => "Unprocessable Entity",
        423 => "Locked",
        428 => "Precondition Required",
        429 => "Too Many Requests",
        500 => "Internal Server Error",
        501 => "Not Implemented",
        502 => "Bad Gateway",
        503 => "Service Unavailable",
        504 => "Gateway Timeout",
        _ => "",
    }
}

/// The transport code of an error the HTTP framework raises itself (extractor rejections, body
/// size, negotiation), mirroring Go `problem.statusCode`.
pub fn transport_code(status: u16) -> &'static str {
    use crate::codes;
    match status {
        400 => codes::BAD_REQUEST,
        422 => codes::VALIDATION_FAILED,
        401 => codes::UNAUTHENTICATED,
        403 => codes::FORBIDDEN,
        404 => codes::NOT_FOUND,
        405 => codes::METHOD_NOT_ALLOWED,
        406 => codes::NOT_ACCEPTABLE,
        413 => codes::PAYLOAD_TOO_LARGE,
        415 => codes::UNSUPPORTED_MEDIA_TYPE,
        429 => codes::RATE_LIMITED,
        _ => codes::INTERNAL,
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: Problem JSON has the Go field names and omits empty members"]
    fn problem_json_shape() {}

    #[test]
    #[ignore = "test ticket: transport_code maps each framework status like Go statusCode"]
    fn transport_codes() {}
}
