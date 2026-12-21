//! Direct-to-Blob `FileStore` implementation speaking the Vercel Blob API v13
//! protocol. Works identically against production Vercel Blob and the local
//! `apps/blob-emulator/` (`FILE_STORE=local` + `BLOB_EMULATOR_URL`).

use std::collections::BTreeMap;
use std::time::Duration as StdDuration;

use async_trait::async_trait;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use hmac::{Hmac, KeyInit, Mac};
use reqwest::{Client, StatusCode};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use time::{Duration, OffsetDateTime};

use crate::application::error::{RepoResult, RepositoryError};
use crate::application::file_service::iso_millis;
use crate::application::file_store::{DownloadCredential, FileMeta, FileStore, UploadCredential};
use crate::domain::files::is_valid_storage_key;

pub const VERCEL_BLOB_API_BASE: &str = "https://vercel.com/api/blob";
const API_VERSION: &str = "13";
const REQUEST_TIMEOUT: StdDuration = StdDuration::from_secs(15);

#[derive(Debug, Clone)]
pub struct BlobConfig {
    pub api_base: String,
    pub read_base: String,
    pub bearer_token: String,
    pub store_id: Option<String>,
}

impl BlobConfig {
    /// Production Vercel Blob private store (`store_...` id extracted from
    /// `vercel_blob_rw_<storeId>_...` token when not passed explicitly).
    pub fn vercel(token: impl Into<String>, store_id: Option<String>) -> Result<Self, String> {
        let token = token.into().trim().to_string();
        if token.is_empty() {
            return Err("BLOB_READ_WRITE_TOKEN is required when FILE_STORE=blob".into());
        }
        let raw_store_id = store_id
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .or_else(|| extract_store_id_from_token(&token))
            .ok_or_else(|| "BLOB_STORE_ID could not be determined from BLOB_READ_WRITE_TOKEN".to_string())?;
        let host_id = raw_store_id
            .strip_prefix("store_")
            .unwrap_or(&raw_store_id)
            .to_ascii_lowercase();
        let header_id = if raw_store_id.starts_with("store_") {
            raw_store_id
        } else {
            format!("store_{raw_store_id}")
        };
        Ok(Self {
            api_base: VERCEL_BLOB_API_BASE.to_string(),
            read_base: format!("https://{host_id}.private.blob.vercel-storage.com"),
            bearer_token: token,
            store_id: Some(header_id),
        })
    }

    /// Local Node.js + Express emulator (`apps/blob-emulator/`).
    pub fn local(emulator_url: impl Into<String>, token: Option<String>) -> Result<Self, String> {
        let base = emulator_url.into().trim().trim_end_matches('/').to_string();
        if base.is_empty() {
            return Err("BLOB_EMULATOR_URL is required when FILE_STORE=local".into());
        }
        let bearer = token
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "local-emulator-token".into());
        Ok(Self {
            api_base: format!("{base}/api/blob"),
            read_base: format!("{base}/blob"),
            bearer_token: bearer,
            store_id: None,
        })
    }
}

/// Extracts `<storeId>` from `vercel_blob_rw_<storeId>_<secret>`.
pub fn extract_store_id_from_token(token: &str) -> Option<String> {
    let rest = token.strip_prefix("vercel_blob_rw_")?;
    let (store_id, _) = rest.split_once('_')?;
    (!store_id.is_empty()).then(|| store_id.to_string())
}

fn percent_encode(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || b"-_.~".contains(&byte) {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

/// Computes `base64url(HMAC-SHA256(clientSigningToken, canonical))` using the
/// sorted-lines canonical format from `@vercel/blob` v13.
pub fn presign_canonical(client_signing_token: &str, operation: &str, pathname: &str, params: &[(&str, &str)]) -> String {
    let mut lines: Vec<String> = Vec::with_capacity(params.len() + 2);
    lines.push(format!("operation={operation}"));
    lines.push(format!("pathname={pathname}"));
    for (k, v) in params {
        lines.push(format!("{k}={v}"));
    }
    lines.sort();
    let canonical = lines.join("\n");
    let mut mac = <Hmac<Sha256> as KeyInit>::new_from_slice(client_signing_token.as_bytes())
        .expect("HMAC accepts keys of any length");
    mac.update(canonical.as_bytes());
    URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SignedTokenRequest<'a> {
    pathname: &'a str,
    operations: &'a [&'a str],
    valid_until: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    maximum_size_in_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    allowed_content_types: Option<&'a [&'a str]>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SignedTokenResponse {
    delegation_token: String,
    client_signing_token: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StatResponse {
    pathname: String,
    size: u64,
    content_type: Option<String>,
}

#[derive(Serialize)]
struct DeleteRequest<'a> {
    urls: &'a [String],
}

pub struct BlobFileStore {
    client: Client,
    config: BlobConfig,
}

impl BlobFileStore {
    pub fn new(config: BlobConfig) -> RepoResult<Self> {
        let client = Client::builder()
            .timeout(REQUEST_TIMEOUT)
            .build()
            .map_err(|e| RepositoryError::new(format!("blob http client init failed: {e}")))?;
        Ok(Self { client, config })
    }

    fn object_url(&self, key: &str) -> String {
        format!("{}/{}", self.config.read_base, percent_encode(key))
    }

    fn auth_headers(&self, builder: reqwest::RequestBuilder) -> reqwest::RequestBuilder {
        let builder = builder
            .header("x-api-version", API_VERSION)
            .bearer_auth(&self.config.bearer_token);
        match &self.config.store_id {
            Some(id) => builder.header("x-vercel-blob-store-id", id),
            None => builder,
        }
    }

    async fn request_signed_token(
        &self,
        body: &SignedTokenRequest<'_>,
    ) -> RepoResult<SignedTokenResponse> {
        let url = format!("{}/signed-token", self.config.api_base);
        let response = self
            .auth_headers(self.client.post(&url).json(body))
            .send()
            .await
            .map_err(|e| RepositoryError::new(format!("blob signed-token request failed: {e}")))?;
        if !response.status().is_success() {
            let status = response.status();
            let text = response.text().await.unwrap_or_default();
            return Err(RepositoryError::new(format!("blob signed-token returned {status}: {text}")));
        }
        response
            .json::<SignedTokenResponse>()
            .await
            .map_err(|e| RepositoryError::new(format!("blob signed-token invalid response: {e}")))
    }
}

#[async_trait]
impl FileStore for BlobFileStore {
    async fn issue_upload(
        &self,
        key: &str,
        max_bytes: u64,
        mime_type: &str,
        ttl: Duration,
    ) -> RepoResult<UploadCredential> {
        if !is_valid_storage_key(key) {
            return Err(RepositoryError::new("invalid storage key"));
        }
        let expires = OffsetDateTime::now_utc() + ttl;
        let valid_until_ms = expires.unix_timestamp() * 1000;
        let max_bytes_str = max_bytes.to_string();
        let ops = ["put"];
        let types = [mime_type];

        let token = self
            .request_signed_token(&SignedTokenRequest {
                pathname: key,
                operations: &ops,
                valid_until: valid_until_ms,
                maximum_size_in_bytes: Some(max_bytes),
                allowed_content_types: Some(&types),
            })
            .await?;

        // Match @vercel/blob v13: omit vercel-blob-valid-until when equal to
        // delegation validUntil, and pin add-random-suffix=false so the stored
        // pathname matches `key` when stat/download runs later.
        let sig_params = [
            ("vercel-blob-add-random-suffix", "false"),
            ("vercel-blob-allow-overwrite", "true"),
            ("vercel-blob-allowed-content-types", mime_type),
            ("vercel-blob-maximum-size-in-bytes", max_bytes_str.as_str()),
        ];
        let signature = presign_canonical(&token.client_signing_token, "put", key, &sig_params);
        let upload_url = format!(
            "{}/?pathname={}&vercel-blob-add-random-suffix=false&vercel-blob-allow-overwrite=true&vercel-blob-allowed-content-types={}&vercel-blob-maximum-size-in-bytes={}&vercel-blob-delegation={}&vercel-blob-signature={}",
            self.config.api_base,
            percent_encode(key),
            percent_encode(mime_type),
            percent_encode(&max_bytes_str),
            percent_encode(&token.delegation_token),
            percent_encode(&signature),
        );

        let mut headers = BTreeMap::new();
        headers.insert("content-type".to_string(), mime_type.to_string());
        Ok(UploadCredential {
            key: key.to_string(),
            upload_url,
            upload_token: token.delegation_token,
            headers,
            expires_at: iso_millis(expires),
        })
    }

    async fn issue_download(&self, key: &str, ttl: Duration) -> RepoResult<DownloadCredential> {
        if !is_valid_storage_key(key) {
            return Err(RepositoryError::new("invalid storage key"));
        }
        let expires = OffsetDateTime::now_utc() + ttl;
        let valid_until_ms = expires.unix_timestamp() * 1000;
        let ops = ["get", "head"];

        let token = self
            .request_signed_token(&SignedTokenRequest {
                pathname: key,
                operations: &ops,
                valid_until: valid_until_ms,
                maximum_size_in_bytes: None,
                allowed_content_types: None,
            })
            .await?;

        // Match @vercel/blob v13: omit vercel-blob-valid-until when equal to delegation validUntil.
        let signature = presign_canonical(&token.client_signing_token, "get", key, &[]);
        let url = format!(
            "{}?vercel-blob-delegation={}&vercel-blob-signature={}",
            self.object_url(key),
            percent_encode(&token.delegation_token),
            percent_encode(&signature),
        );
        Ok(DownloadCredential { url, expires_at: iso_millis(expires) })
    }

    async fn stat(&self, key: &str) -> RepoResult<Option<FileMeta>> {
        if !is_valid_storage_key(key) {
            return Ok(None);
        }
        let target = self.object_url(key);
        let url = format!("{}?url={}", self.config.api_base, percent_encode(&target));
        let response = self
            .auth_headers(self.client.get(&url))
            .send()
            .await
            .map_err(|e| RepositoryError::new(format!("blob stat request failed: {e}")))?;
        if response.status() == StatusCode::NOT_FOUND {
            return Ok(None);
        }
        if !response.status().is_success() {
            let status = response.status();
            let text = response.text().await.unwrap_or_default();
            return Err(RepositoryError::new(format!("blob stat returned {status}: {text}")));
        }
        let meta = response
            .json::<StatResponse>()
            .await
            .map_err(|e| RepositoryError::new(format!("blob stat invalid response: {e}")))?;
        let file_name = meta
            .pathname
            .rsplit('/')
            .next()
            .unwrap_or(&meta.pathname)
            .to_string();
        Ok(Some(FileMeta {
            file_name,
            mime_type: meta.content_type.unwrap_or_else(|| "application/octet-stream".into()),
            size: meta.size,
        }))
    }

    async fn delete(&self, key: &str) -> RepoResult<()> {
        if !is_valid_storage_key(key) {
            return Ok(());
        }
        let urls = [self.object_url(key)];
        let url = format!("{}/delete", self.config.api_base);
        let response = self
            .auth_headers(self.client.post(&url).json(&DeleteRequest { urls: &urls }))
            .send()
            .await
            .map_err(|e| RepositoryError::new(format!("blob delete request failed: {e}")))?;
        if response.status() == StatusCode::NOT_FOUND || response.status().is_success() {
            return Ok(());
        }
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        Err(RepositoryError::new(format!("blob delete returned {status}: {text}")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_store_id_from_rw_token() {
        assert_eq!(
            extract_store_id_from_token("vercel_blob_rw_hKcEwMltIsdmwe7Z_secretpart"),
            Some("hKcEwMltIsdmwe7Z".to_string())
        );
        assert_eq!(extract_store_id_from_token("invalid"), None);
    }

    #[test]
    fn vercel_config_normalizes_private_host_without_store_prefix() {
        let cfg = BlobConfig::vercel("vercel_blob_rw_AbCd123_secret", None).unwrap();
        assert_eq!(cfg.read_base, "https://abcd123.private.blob.vercel-storage.com");
        assert_eq!(cfg.store_id.as_deref(), Some("store_AbCd123"));
    }

    #[test]
    fn local_config_rejects_empty_url() {
        assert!(BlobConfig::local("   ", None).is_err());
        let cfg = BlobConfig::local("http://127.0.0.1:4010/", None).unwrap();
        assert_eq!(cfg.api_base, "http://127.0.0.1:4010/api/blob");
        assert_eq!(cfg.read_base, "http://127.0.0.1:4010/blob");
    }

    #[test]
    fn presign_is_deterministic_and_sorted() {
        let a = presign_canonical("key1", "put", "a.pdf", &[("vercel-blob-valid-until", "123")]);
        let b = presign_canonical("key1", "put", "a.pdf", &[("vercel-blob-valid-until", "123")]);
        let c = presign_canonical("key1", "get", "a.pdf", &[("vercel-blob-valid-until", "123")]);
        assert_eq!(a, b);
        assert_ne!(a, c);
        assert!(!a.contains('='));
    }
}
