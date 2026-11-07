//! The S3-compatible driver (AWS S3, MinIO, R2) on opendal. Blank credentials still build the
//! driver: the app boots and only the first storage call fails.

use std::collections::BTreeMap;
use std::time::Duration;

use async_trait::async_trait;
use chrono::Utc;
use opendal::services::S3;
use opendal::{ErrorKind, Operator};

use crate::{ObjectInfo, ObjectStore, PutRequest, StorageError, StorageResult};

/// Options of the driver (the `S3_*` env, mapped by `app`).
#[derive(Debug, Clone, Default)]
pub struct S3Options {
    pub bucket: String,
    pub region: String,
    pub access_key_id: Option<String>,
    pub secret_access_key: Option<String>,
    /// A custom endpoint (MinIO, R2); opendal addresses it path-style, so `force_path_style`
    /// needs no switch.
    pub endpoint: Option<String>,
    /// Prepended to every key; a `/` is added when missing.
    pub key_prefix: String,
}

/// The S3 [`ObjectStore`].
pub struct S3Store {
    op: Operator,
    bucket: String,
    prefix: String,
}

impl S3Store {
    /// Builds the client (no network call).
    pub fn new(o: S3Options) -> StorageResult<Self> {
        let mut b = S3::default()
            .bucket(&o.bucket)
            .region(&o.region)
            .disable_ec2_metadata();
        if let Some(k) = o.access_key_id.as_deref().filter(|k| !k.is_empty()) {
            b = b.access_key_id(k);
            b = b.secret_access_key(o.secret_access_key.as_deref().unwrap_or_default());
        }
        if let Some(e) = o.endpoint.as_deref().filter(|e| !e.is_empty()) {
            b = b.endpoint(e);
        }
        let op = Operator::new(b).map_err(|e| StorageError::Config(e.to_string()))?;
        let mut prefix = o.key_prefix;
        if !prefix.is_empty() && !prefix.ends_with('/') {
            prefix.push('/');
        }
        Ok(Self {
            op,
            bucket: o.bucket,
            prefix,
        })
    }

    fn key(&self, k: &str) -> String {
        format!("{}{}", self.prefix, k.trim_start_matches('/'))
    }
}

fn map(e: opendal::Error) -> StorageError {
    if e.kind() == ErrorKind::NotFound {
        StorageError::NotFound
    } else {
        StorageError::Backend(e.to_string())
    }
}

#[async_trait]
impl ObjectStore for S3Store {
    async fn presign_put(
        &self,
        key: &str,
        content_type: &str,
        _size: u64,
        ttl: Duration,
    ) -> StorageResult<PutRequest> {
        // opendal signs the content type but cannot sign the length; the files module checks the
        // stored size with `head` when the upload is confirmed (RB-1.12 Notes).
        let req = self
            .op
            .presign_write_with(&self.key(key), ttl)
            .content_type(content_type)
            .await
            .map_err(map)?;
        let headers: BTreeMap<String, String> = req
            .header()
            .iter()
            .filter(|(n, _)| !n.as_str().eq_ignore_ascii_case("host"))
            .filter_map(|(n, v)| Some((n.as_str().to_owned(), v.to_str().ok()?.to_owned())))
            .collect();
        let expires_at = Utc::now() + chrono::Duration::from_std(ttl).unwrap_or_default();
        Ok(PutRequest {
            url: req.uri().to_string(),
            method: req.method().as_str().to_owned(),
            headers,
            expires_at,
        })
    }

    async fn presign_get(&self, key: &str, ttl: Duration) -> StorageResult<String> {
        let req = self
            .op
            .presign_read(&self.key(key), ttl)
            .await
            .map_err(map)?;
        Ok(req.uri().to_string())
    }

    async fn head(&self, key: &str) -> StorageResult<ObjectInfo> {
        let m = self.op.stat(&self.key(key)).await.map_err(map)?;
        Ok(ObjectInfo {
            size: m.content_length(),
            content_type: m.content_type().unwrap_or_default().to_owned(),
            etag: m.etag().unwrap_or_default().trim_matches('"').to_owned(),
        })
    }

    async fn delete(&self, key: &str) -> StorageResult<()> {
        self.op.delete(&self.key(key)).await.map_err(map)
    }

    async fn get(&self, key: &str) -> StorageResult<Vec<u8>> {
        Ok(self.op.read(&self.key(key)).await.map_err(map)?.to_vec())
    }

    async fn put(&self, key: &str, data: Vec<u8>, content_type: &str) -> StorageResult<()> {
        self.op
            .write_with(&self.key(key), data)
            .content_type(content_type)
            .await
            .map(|_| ())
            .map_err(map)
    }

    async fn copy(&self, src_key: &str, dst_key: &str) -> StorageResult<()> {
        self.op
            .copy(&self.key(src_key), &self.key(dst_key))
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
