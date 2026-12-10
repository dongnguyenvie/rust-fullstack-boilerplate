//! `rb_bin_cli routes`: every operation of the contract on one line, `METHOD PATH OPERATION ID
//! AUTH`, read from the OpenAPI document `openapi` builds in process, never from the YAML file
//! (`pnpm --filter rust-api routes [--filter <substr>] [--json]`).

use std::borrow::Cow;
use std::fmt::Write as _;
use std::io::Write as _;

use serde_json::{Value, json};
use utoipa::openapi::path::Operation;
use utoipa::openapi::security::SecurityRequirement;
use utoipa::openapi::{OpenApi, PathItem};

/// The arguments of `routes`: `--filter <substr>` (also `--filter=<substr>`) and `--json`.
#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Options {
    /// Keeps the routes whose method, path, operation id or auth contains the text, whatever
    /// the case.
    pub filter: Option<String>,
    /// Prints a JSON array (one object per line) instead of the table.
    pub json: bool,
}

/// One operation of the contract.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Route {
    pub method: Cow<'static, str>,
    pub path: String,
    /// `None` when the operation was declared without one.
    pub operation_id: Option<String>,
    /// The names of the security schemes the operation accepts: `+` between the schemes one
    /// requirement needs, `|` between its requirements, `anonymous` for the requirement that
    /// needs no credential, `none` when the operation has no requirement.
    pub auth: String,
}

/// Reads the arguments after `routes`.
pub fn options(args: &[String]) -> Result<Options, String> {
    let mut options = Options::default();
    let mut args = args.iter();
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--json" => options.json = true,
            "--filter" => match args.next() {
                Some(text) => options.filter = Some(text.clone()),
                None => return Err("--filter needs a text: routes --filter <substr>".to_owned()),
            },
            other => match other.strip_prefix("--filter=") {
                Some(text) => options.filter = Some(text.to_owned()),
                None => return Err(format!("unknown argument {other:?}")),
            },
        }
    }
    Ok(options)
}

/// What `routes` prints: the contract built offline (`rb_app::document`), as the options ask.
pub fn listing(options: &Options) -> anyhow::Result<String> {
    render(&routes(&rb_app::document()?), options)
}

/// `routes`: the listing on stdout.
pub fn run(options: Options) -> anyhow::Result<()> {
    std::io::stdout()
        .lock()
        .write_all(listing(&options)?.as_bytes())?;
    Ok(())
}

/// The table, or the JSON array, of the routes the filter keeps.
fn render(all: &[Route], options: &Options) -> anyhow::Result<String> {
    let shown: Vec<&Route> = all
        .iter()
        .filter(|r| {
            options
                .filter
                .as_deref()
                .is_none_or(|text| matches(r, text))
        })
        .collect();
    if options.json {
        json(&shown)
    } else {
        Ok(table(&shown))
    }
}

/// Every operation of the document, sorted by path, then method.
pub fn routes(doc: &OpenApi) -> Vec<Route> {
    let mut routes: Vec<Route> = doc
        .paths
        .paths
        .iter()
        .flat_map(|(path, item)| {
            operations(item).map(|(method, op)| Route {
                method,
                path: path.clone(),
                operation_id: op.operation_id.clone(),
                // An operation without `security` of its own has the document's.
                auth: auth(op.security.as_deref().or(doc.security.as_deref())),
            })
        })
        .collect();
    routes.sort_by(|a, b| (&a.path, &a.method).cmp(&(&b.path, &b.method)));
    routes
}

/// The operations of a path item: the HTTP methods, then the custom ones.
fn operations(item: &PathItem) -> impl Iterator<Item = (Cow<'static, str>, &Operation)> {
    [
        ("GET", &item.get),
        ("PUT", &item.put),
        ("POST", &item.post),
        ("DELETE", &item.delete),
        ("OPTIONS", &item.options),
        ("HEAD", &item.head),
        ("PATCH", &item.patch),
        ("TRACE", &item.trace),
        ("QUERY", &item.query),
    ]
    .into_iter()
    .filter_map(|(method, op)| op.as_ref().map(|op| (Cow::Borrowed(method), op)))
    .chain(
        item.additional_operations
            .iter()
            .map(|(method, op)| (Cow::Owned(method.clone()), op)),
    )
}

/// The `security` that applies to an operation as one word ([`Route::auth`]).
fn auth(security: Option<&[SecurityRequirement]>) -> String {
    let Some(requirements) = security.filter(|r| !r.is_empty()) else {
        return "none".to_owned();
    };
    requirements
        .iter()
        .map(|requirement| match serde_json::to_value(requirement) {
            Ok(Value::Object(schemes)) if !schemes.is_empty() => {
                schemes.keys().cloned().collect::<Vec<_>>().join("+")
            }
            // A requirement serializes as an object of its schemes; an empty one is anonymous.
            _ => "anonymous".to_owned(),
        })
        .collect::<Vec<_>>()
        .join("|")
}

/// Whether any column of the route contains the text, whatever the case.
fn matches(route: &Route, text: &str) -> bool {
    let text = text.to_lowercase();
    [
        route.method.as_ref(),
        route.path.as_str(),
        route.operation_id.as_deref().unwrap_or_default(),
        route.auth.as_str(),
    ]
    .iter()
    .any(|value| value.to_lowercase().contains(&text))
}

/// The value of a route in one column of the table.
type Column = fn(&Route) -> &str;

/// The table: a header, then one row per route, each column as wide as its widest value.
fn table(routes: &[&Route]) -> String {
    const COLUMNS: [(&str, Column); 4] = [
        ("METHOD", |r| r.method.as_ref()),
        ("PATH", |r| r.path.as_str()),
        ("OPERATION ID", |r| r.operation_id.as_deref().unwrap_or("-")),
        ("AUTH", |r| r.auth.as_str()),
    ];
    let widths = COLUMNS.map(|(header, column)| {
        routes
            .iter()
            .map(|r| column(r).len())
            .chain([header.len()])
            .max()
            .unwrap_or(0)
    });
    let mut out = String::new();
    row(&mut out, COLUMNS.map(|(header, _)| header), widths);
    for r in routes {
        row(&mut out, COLUMNS.map(|(_, column)| column(r)), widths);
    }
    out
}

/// One row: three padded columns, then the last one.
fn row(out: &mut String, cells: [&str; 4], widths: [usize; 4]) {
    let [a, b, c, _] = widths.map(|w| w + 1);
    let _ = writeln!(
        out,
        "{:<a$}{:<b$}{:<c$}{}",
        cells[0], cells[1], cells[2], cells[3]
    );
}

/// The JSON array: one object per line, the columns of the table as its fields.
fn json(routes: &[&Route]) -> anyhow::Result<String> {
    let mut out = String::from("[");
    for (i, r) in routes.iter().enumerate() {
        out.push_str(if i == 0 { "\n  " } else { ",\n  " });
        out.push_str(&serde_json::to_string(&json!({
            "method": r.method,
            "path": r.path,
            "operationId": r.operation_id,
            "auth": r.auth,
        }))?);
    }
    if !routes.is_empty() {
        out.push('\n');
    }
    out.push_str("]\n");
    Ok(out)
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)]

    use utoipa::openapi::HttpMethod::{self, Get, Post};
    use utoipa::openapi::path::OperationBuilder;
    use utoipa::openapi::{Info, OpenApi, OpenApiBuilder, PathsBuilder};

    use super::*;

    fn requirement(scheme: &str) -> SecurityRequirement {
        SecurityRequirement::new(scheme, Vec::<String>::new())
    }

    type Op = (
        &'static str,
        HttpMethod,
        Option<&'static str>,
        Vec<SecurityRequirement>,
    );

    /// A document with one operation per `(path, method, id, security)`, under a global
    /// `security` that an operation without its own has.
    fn doc(global: Option<Vec<SecurityRequirement>>, ops: impl IntoIterator<Item = Op>) -> OpenApi {
        OpenApiBuilder::new()
            .info(Info::new("API", "1.0.0"))
            .paths(
                ops.into_iter()
                    .fold(
                        PathsBuilder::new(),
                        |paths, (path, method, id, security)| {
                            let op = security
                                .into_iter()
                                .fold(
                                    OperationBuilder::new().operation_id(id),
                                    OperationBuilder::security,
                                )
                                .build();
                            paths.path(path, PathItem::new(method, op))
                        },
                    )
                    .build(),
            )
            .security(global)
            .build()
    }

    fn args(args: &[&str]) -> Vec<String> {
        args.iter().map(|a| (*a).to_owned()).collect()
    }

    /// The rows of a table, each split into its columns.
    fn columns(out: &str) -> Vec<Vec<&str>> {
        out.lines()
            .map(|l| l.split_whitespace().collect())
            .collect()
    }

    /// A public, a member and an admin operation.
    fn sample() -> OpenApi {
        doc(
            None,
            [
                ("/v1/app/status", Get, Some("appStatus"), vec![]),
                (
                    "/v1/auth/sign-out",
                    Post,
                    Some("signOut"),
                    vec![requirement("memberBearer")],
                ),
                (
                    "/v1/admin/users",
                    Get,
                    Some("adminUsers"),
                    vec![requirement("adminBearer")],
                ),
            ],
        )
    }

    #[tokio::test]
    async fn contract_routes() {
        let out = listing(&Options::default()).unwrap();
        let listed = columns(&out);
        assert_eq!(listed[0].join(" "), "METHOD PATH OPERATION ID AUTH");
        for known in [
            ["GET", "/healthz", "healthz", "none"],
            ["GET", "/v1/app/status", "appStatus", "none"],
            ["POST", "/v1/auth/sign-out", "signOut", "memberBearer"],
            ["GET", "/v1/admin/users", "adminUsers", "adminBearer"],
        ] {
            assert!(listed.contains(&known.to_vec()), "{known:?} not in\n{out}");
        }
        // Sorted by path, then method.
        let keys: Vec<(&str, &str)> = listed[1..].iter().map(|r| (r[1], r[0])).collect();
        let mut sorted = keys.clone();
        sorted.sort_unstable();
        assert_eq!(keys, sorted);
    }

    #[test]
    fn sorted_by_path_then_method() {
        let doc = doc(
            None,
            [
                ("/b", Post, Some("b"), vec![]),
                ("/a", Post, Some("aPost"), vec![]),
                ("/a", Get, Some("aGet"), vec![]),
            ],
        );
        let routes = routes(&doc);
        let listed: Vec<(&str, &str, Option<&str>)> = routes
            .iter()
            .map(|r| {
                (
                    r.path.as_str(),
                    r.method.as_ref(),
                    r.operation_id.as_deref(),
                )
            })
            .collect();
        assert_eq!(
            listed,
            [
                ("/a", "GET", Some("aGet")),
                ("/a", "POST", Some("aPost")),
                ("/b", "POST", Some("b")),
            ]
        );
    }

    #[test]
    fn auth_column() {
        let doc = doc(
            None,
            [
                ("/none", Get, Some("none"), vec![]),
                (
                    "/member",
                    Get,
                    Some("member"),
                    vec![requirement("memberBearer")],
                ),
                (
                    "/either",
                    Get,
                    Some("either"),
                    vec![requirement("a"), requirement("b")],
                ),
                (
                    "/both",
                    Get,
                    Some("both"),
                    vec![requirement("a").add("b", Vec::<String>::new())],
                ),
                (
                    "/optional",
                    Get,
                    Some("optional"),
                    vec![requirement("a"), SecurityRequirement::default()],
                ),
            ],
        );
        let routes = routes(&doc);
        let auth: Vec<&str> = routes.iter().map(|r| r.auth.as_str()).collect();
        assert_eq!(auth, ["a+b", "a|b", "memberBearer", "none", "a|anonymous"]);
    }

    #[test]
    fn security_of_the_document_for_an_operation_without_its_own() {
        let doc = doc(
            Some(vec![requirement("adminBearer")]),
            [
                ("/inherit", Get, Some("inherit"), vec![]),
                ("/own", Get, Some("own"), vec![requirement("memberBearer")]),
            ],
        );
        let routes = routes(&doc);
        let auth: Vec<&str> = routes.iter().map(|r| r.auth.as_str()).collect();
        assert_eq!(auth, ["adminBearer", "memberBearer"]);
    }

    #[test]
    fn table_text() {
        let out = render(&routes(&sample()), &Options::default()).unwrap();
        assert_eq!(
            out,
            "METHOD PATH              OPERATION ID AUTH\n\
             GET    /v1/admin/users   adminUsers   adminBearer\n\
             GET    /v1/app/status    appStatus    none\n\
             POST   /v1/auth/sign-out signOut      memberBearer\n"
        );
        // An operation declared without an id is listed under `-`.
        let doc = doc(None, [("/nameless", Get, None, vec![])]);
        assert_eq!(
            render(&routes(&doc), &Options::default()).unwrap(),
            "METHOD PATH      OPERATION ID AUTH\nGET    /nameless -            none\n"
        );
    }

    #[test]
    fn filter_keeps_the_routes_with_the_text_in_any_column() {
        let contract = sample();
        // `/v1/admin/users` has it in its path, its id and its auth; the others nowhere.
        let admin = options(&args(&["--filter", "ADMIN"])).unwrap();
        assert_eq!(
            render(&routes(&contract), &admin).unwrap(),
            "METHOD PATH            OPERATION ID AUTH\nGET    /v1/admin/users adminUsers   adminBearer\n"
        );
        let sign_out = options(&args(&["--filter=SIGN-out"])).unwrap();
        let posts = options(&args(&["--filter", "post"])).unwrap();
        for options in [sign_out, posts] {
            let out = render(&routes(&contract), &options).unwrap();
            assert_eq!(
                columns(&out)[1..],
                [["POST", "/v1/auth/sign-out", "signOut", "memberBearer"]]
            );
        }
    }

    #[test]
    fn json_is_an_array_with_the_columns_as_fields() {
        let contract = sample();
        let all = Options {
            json: true,
            filter: None,
        };
        let out = render(&routes(&contract), &all).unwrap();
        assert_eq!(
            serde_json::from_str::<Value>(&out).unwrap(),
            json!([
                {
                    "method": "GET",
                    "path": "/v1/admin/users",
                    "operationId": "adminUsers",
                    "auth": "adminBearer",
                },
                {
                    "method": "GET",
                    "path": "/v1/app/status",
                    "operationId": "appStatus",
                    "auth": "none",
                },
                {
                    "method": "POST",
                    "path": "/v1/auth/sign-out",
                    "operationId": "signOut",
                    "auth": "memberBearer",
                },
            ])
        );
        // One object per line.
        assert_eq!(out.lines().count(), 5);
        let nameless = doc(None, [("/nameless", Get, None, vec![])]);
        assert!(
            render(&routes(&nameless), &all)
                .unwrap()
                .contains("\"operationId\":null")
        );
        let none = Options {
            json: true,
            filter: Some("no such route".to_owned()),
        };
        assert_eq!(render(&routes(&contract), &none).unwrap(), "[]\n");
    }

    #[test]
    fn options_are_read_or_refused() {
        assert_eq!(options(&[]).unwrap(), Options::default());
        assert_eq!(
            options(&args(&["--filter", "admin", "--json"])).unwrap(),
            Options {
                filter: Some("admin".to_owned()),
                json: true
            }
        );
        assert!(
            options(&args(&["--filter"]))
                .unwrap_err()
                .contains("--filter needs a text")
        );
        assert!(
            options(&args(&["--json=yes"]))
                .unwrap_err()
                .contains("unknown argument")
        );
    }
}
