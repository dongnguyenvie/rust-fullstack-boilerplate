//! The S3-compatible driver (AWS S3, MinIO, R2) on aws-sdk-s3. Blank credentials still build the
//! driver: the app boots and only the first storage call fails.

use std::collections::BTreeMap;
use std::time::Duration;

use async_trait::async_trait;
use aws_sdk_s3::Client;
use aws_sdk_s3::config::{BehaviorVersion, Credentials, Region};
use aws_sdk_s3::error::{DisplayErrorContext, SdkError};
use aws_sdk_s3::presigning::PresigningConfig;
use aws_sdk_s3::primitives::ByteStream;
use chrono::Utc;

use crate::{ObjectInfo, ObjectStore, PutRequest, StorageError, StorageResult};

/// Options of the driver (the `S3_*` env, mapped by `app`).
#[derive(Debug, Clone, Default)]
pub struct S3Options {
    pub bucket: String,
    pub region: String,
    pub access_key_id: Option<String>,
    pub secret_access_key: Option<String>,
    /// A custom endpoint (MinIO, R2); addressed path-style.
    pub endpoint: Option<String>,
    /// Prepended to every key; a `/` is added when missing.
    pub key_prefix: String,
}

/// The S3 [`ObjectStore`].
pub struct S3Store {
    client: Client,
    bucket: String,
    prefix: String,
}

impl S3Store {
    /// Builds the client (no network call).
    pub fn new(o: S3Options) -> StorageResult<Self> {
        let mut c = aws_sdk_s3::Config::builder()
            .behavior_version(BehaviorVersion::latest())
            .region(Region::new(o.region.clone()))
            .force_path_style(true);
        if let Some(k) = o.access_key_id.as_deref().filter(|k| !k.is_empty()) {
            c = c.credentials_provider(Credentials::new(
                k,
                o.secret_access_key.clone().unwrap_or_default(),
                None,
                None,
                "rb-static",
            ));
        }
        if let Some(e) = o.endpoint.as_deref().filter(|e| !e.is_empty()) {
            c = c.endpoint_url(e);
        }
        let client = Client::from_conf(c.build());
        let mut prefix = o.key_prefix;
        if !prefix.is_empty() && !prefix.ends_with('/') {
            prefix.push('/');
        }
        Ok(Self {
            client,
            bucket: o.bucket,
            prefix,
        })
    }

    fn key(&self, k: &str) -> String {
        format!("{}{}", self.prefix, k.trim_start_matches('/'))
    }
}

fn map<E>(e: SdkError<E>) -> StorageError
where
    E: std::error::Error + Send + Sync + 'static,
{
    if let SdkError::ServiceError(s) = &e
        && s.raw().status().as_u16() == 404
    {
        return StorageError::NotFound;
    }
    StorageError::Backend(DisplayErrorContext(&e).to_string())
}

fn presign_cfg(ttl: Duration) -> StorageResult<PresigningConfig> {
    PresigningConfig::expires_in(ttl).map_err(|e| StorageError::Config(e.to_string()))
}

#[async_trait]
impl ObjectStore for S3Store {
    async fn presign_put(
        &self,
        key: &str,
        content_type: &str,
        size: u64,
        ttl: Duration,
    ) -> StorageResult<PutRequest> {
        // Content-Type and Content-Length are signed, like the Go API: a body of another size or
        // type is rejected by the store.
        let req = self
            .client
            .put_object()
            .bucket(&self.bucket)
            .key(self.key(key))
            .content_type(content_type)
            .content_length(i64::try_from(size).unwrap_or(i64::MAX))
            .presigned(presign_cfg(ttl)?)
            .await
            .map_err(map)?;
        let headers: BTreeMap<String, String> = req
            .headers()
            .filter(|(n, _)| !n.eq_ignore_ascii_case("host"))
            .map(|(n, v)| (n.to_owned(), v.to_owned()))
            .collect();
        let expires_at = Utc::now() + chrono::Duration::from_std(ttl).unwrap_or_default();
        Ok(PutRequest {
            url: req.uri().to_owned(),
            method: req.method().to_owned(),
            headers,
            expires_at,
        })
    }

    async fn presign_get(&self, key: &str, ttl: Duration) -> StorageResult<String> {
        let req = self
            .client
            .get_object()
            .bucket(&self.bucket)
            .key(self.key(key))
            .presigned(presign_cfg(ttl)?)
            .await
            .map_err(map)?;
        Ok(req.uri().to_owned())
    }

    async fn head(&self, key: &str) -> StorageResult<ObjectInfo> {
        let m = self
            .client
            .head_object()
            .bucket(&self.bucket)
            .key(self.key(key))
            .send()
            .await
            .map_err(map)?;
        Ok(ObjectInfo {
            size: u64::try_from(m.content_length().unwrap_or(0)).unwrap_or(0),
            content_type: m.content_type().unwrap_or_default().to_owned(),
            etag: m.e_tag().unwrap_or_default().trim_matches('"').to_owned(),
        })
    }

    async fn delete(&self, key: &str) -> StorageResult<()> {
        self.client
            .delete_object()
            .bucket(&self.bucket)
            .key(self.key(key))
            .send()
            .await
            .map(|_| ())
            .map_err(map)
    }

    async fn get(&self, key: &str) -> StorageResult<Vec<u8>> {
        let o = self
            .client
            .get_object()
            .bucket(&self.bucket)
            .key(self.key(key))
            .send()
            .await
            .map_err(map)?;
        let b = o
            .body
            .collect()
            .await
            .map_err(|e| StorageError::Backend(e.to_string()))?;
        Ok(b.into_bytes().to_vec())
    }

    async fn put(&self, key: &str, data: Vec<u8>, content_type: &str) -> StorageResult<()> {
        self.client
            .put_object()
            .bucket(&self.bucket)
            .key(self.key(key))
            .content_type(content_type)
            .body(ByteStream::from(data))
            .send()
            .await
            .map(|_| ())
            .map_err(map)
    }

    async fn copy(&self, src_key: &str, dst_key: &str) -> StorageResult<()> {
        let src = format!("{}/{}", self.bucket, self.key(src_key));
        self.client
            .copy_object()
            .bucket(&self.bucket)
            .copy_source(src)
            .key(self.key(dst_key))
            .send()
            .await
            .map(|_| ())
            .map_err(map)
    }

    fn bucket(&self) -> &str {
        &self.bucket
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: presign_put signs content type and length, drops the host header"]
    fn presign_put_headers() {}

    #[test]
    #[ignore = "test ticket: head of a missing key is NotFound (MinIO, integration)"]
    fn head_missing_is_not_found() {}
}
