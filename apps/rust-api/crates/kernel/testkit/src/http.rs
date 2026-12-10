//! [`TestClient`]: requests against a router in process (tower `oneshot`, no socket), and
//! [`TestResponse`], whose assertions chain and print the body when they fail.

use axum::Router;
use axum::body::Body;
use axum::http::{HeaderMap, Method, Request, header};
use rb_kernel_core::ids;
use serde_json::Value;
use tower::ServiceExt;

/// Largest response body a test reads.
const BODY_LIMIT: usize = 1 << 20;

/// Sends requests to one router.
#[derive(Clone)]
pub struct TestClient {
    router: Router,
}

impl TestClient {
    pub fn new(router: Router) -> Self {
        Self { router }
    }

    pub fn request(&self, method: Method, path: &str) -> TestRequest {
        TestRequest {
            router: self.router.clone(),
            method,
            path: path.to_owned(),
            headers: Vec::new(),
            body: None,
        }
    }

    pub fn get(&self, path: &str) -> TestRequest {
        self.request(Method::GET, path)
    }

    pub fn post(&self, path: &str) -> TestRequest {
        self.request(Method::POST, path)
    }

    pub fn put(&self, path: &str) -> TestRequest {
        self.request(Method::PUT, path)
    }

    pub fn patch(&self, path: &str) -> TestRequest {
        self.request(Method::PATCH, path)
    }

    pub fn delete(&self, path: &str) -> TestRequest {
        self.request(Method::DELETE, path)
    }
}

/// A request being built; [`send`](Self::send) runs it.
#[must_use = "a request does nothing until `send`"]
pub struct TestRequest {
    router: Router,
    method: Method,
    path: String,
    headers: Vec<(String, String)>,
    body: Option<String>,
}

impl TestRequest {
    /// `Authorization: Bearer <token>`.
    pub fn bearer(self, token: &str) -> Self {
        self.header(header::AUTHORIZATION.as_str(), &format!("Bearer {token}"))
    }

    pub fn header(mut self, name: &str, value: &str) -> Self {
        self.headers.push((name.to_owned(), value.to_owned()));
        self
    }

    /// A JSON body with its content type.
    pub fn json(mut self, body: &Value) -> Self {
        self.body = Some(body.to_string());
        self.header(header::CONTENT_TYPE.as_str(), "application/json")
    }

    /// Sends the request. Without an `x-forwarded-for` of its own it gets a random one, so per-IP
    /// rate limits do not add up across requests.
    pub async fn send(self) -> TestResponse {
        let what = format!("{} {}", self.method, self.path);
        let mut req = Request::builder().method(self.method).uri(&self.path);
        if !self
            .headers
            .iter()
            .any(|(n, _)| n.eq_ignore_ascii_case("x-forwarded-for"))
        {
            let n = ids::new().as_u128();
            let ip = format!("203.0.{}.{}", n % 250 + 1, (n >> 8) % 250 + 1);
            req = req.header("x-forwarded-for", ip);
        }
        for (name, value) in &self.headers {
            req = req.header(name, value);
        }
        let req = req
            .body(self.body.map_or_else(Body::empty, Body::from))
            .expect("request");
        let resp = self.router.oneshot(req).await.expect("infallible router");
        let status = resp.status().as_u16();
        let headers = resp.headers().clone();
        let bytes = axum::body::to_bytes(resp.into_body(), BODY_LIMIT)
            .await
            .expect("response body");
        let text = String::from_utf8_lossy(&bytes).into_owned();
        TestResponse {
            status,
            headers,
            body: serde_json::from_str(&text).unwrap_or(Value::Null),
            text,
            what,
        }
    }
}

/// What came back. A JSON path is dot separated, with a number for an array item:
/// `upload.file.status`, `data.0.id`.
#[derive(Debug)]
pub struct TestResponse {
    pub status: u16,
    pub headers: HeaderMap,
    /// The parsed body, `Null` when it is not JSON.
    pub body: Value,
    pub text: String,
    what: String,
}

impl TestResponse {
    #[track_caller]
    pub fn assert_status(self, status: u16) -> Self {
        assert_eq!(self.status, status, "{}: {}", self.what, self.text);
        self
    }

    #[track_caller]
    pub fn assert_ok(self) -> Self {
        self.assert_status(200)
    }

    #[track_caller]
    pub fn assert_created(self) -> Self {
        self.assert_status(201)
    }

    /// An `application/problem+json` refusal with this status and `code` (ENG-585).
    #[track_caller]
    pub fn assert_problem(self, status: u16, code: &str) -> Self {
        let r = self.assert_status(status).assert_json("code", code);
        let content_type = r.header("content-type").unwrap_or_default();
        assert!(
            content_type.starts_with("application/problem+json"),
            "{}: content type {content_type:?}",
            r.what
        );
        r
    }

    /// The value at `path` equals `want`.
    #[track_caller]
    pub fn assert_json(self, path: &str, want: impl Into<Value>) -> Self {
        let want = want.into();
        assert_eq!(
            self.lookup(path),
            Some(&want),
            "{}: {path} in {}",
            self.what,
            self.text
        );
        self
    }

    /// Something other than `null` is at `path`.
    #[track_caller]
    pub fn assert_json_present(self, path: &str) -> Self {
        assert!(
            self.lookup(path).is_some_and(|v| !v.is_null()),
            "{}: nothing at {path} in {}",
            self.what,
            self.text
        );
        self
    }

    #[track_caller]
    pub fn assert_header(self, name: &str, want: &str) -> Self {
        assert_eq!(
            self.header(name),
            Some(want),
            "{}: header {name}",
            self.what
        );
        self
    }

    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.get(name).and_then(|v| v.to_str().ok())
    }

    pub fn lookup(&self, path: &str) -> Option<&Value> {
        path.split('.').try_fold(&self.body, |v, key| match v {
            Value::Array(items) => items.get(key.parse::<usize>().ok()?),
            _ => v.get(key),
        })
    }

    /// The string at `path`; fails when there is none.
    #[track_caller]
    pub fn string(&self, path: &str) -> String {
        match self.lookup(path).and_then(Value::as_str) {
            Some(s) => s.to_owned(),
            None => panic!("{}: no string at {path} in {}", self.what, self.text),
        }
    }
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use axum::routing::post;
    use serde_json::json;

    use super::*;

    fn client() -> TestClient {
        TestClient::new(Router::new().route(
            "/echo",
            post(|headers: HeaderMap, body: String| async move {
                let auth = headers
                    .get(header::AUTHORIZATION)
                    .and_then(|v| v.to_str().ok())
                    .unwrap_or("")
                    .to_owned();
                let got: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
                (
                    StatusCode::CREATED,
                    [("x-echo", "yes")],
                    json!({"auth": auth, "got": got}).to_string(),
                )
            }),
        ))
    }

    #[tokio::test]
    async fn sends_and_asserts() {
        let r = client()
            .post("/echo")
            .bearer("t")
            .json(&json!({"list": [{"n": 1}]}))
            .send()
            .await
            .assert_created()
            .assert_header("x-echo", "yes")
            .assert_json("auth", "Bearer t")
            .assert_json("got.list.0.n", 1)
            .assert_json_present("got.list");
        assert_eq!(r.string("auth"), "Bearer t");
        assert!(r.lookup("got.list.1").is_none());
    }

    #[tokio::test]
    #[should_panic(expected = "POST /echo")]
    async fn a_failed_assertion_names_the_request() {
        client().post("/echo").send().await.assert_ok();
    }
}
