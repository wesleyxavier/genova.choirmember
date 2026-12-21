//! Appwrite HTTP adapters for social JWT verification and keepalive ping.
//! Reuses `reqwest` 0.12 already present in `Cargo.toml`.

use std::time::Duration;

use async_trait::async_trait;
use reqwest::{Client, StatusCode};
use serde::Deserialize;

use crate::application::ports::{
    SocialAuthKeepalive, SocialAuthVerifier, SocialIdentity, SocialVerifyError,
};

const LIMIT_ONE_QUERY_ENCODED: &str = "%7B%22method%22%3A%22limit%22%2C%22values%22%3A%5B1%5D%7D";

#[derive(Debug, Deserialize)]
struct AppwriteAccountResponse {
    email: String,
    #[serde(rename = "emailVerification", default)]
    email_verification: bool,
    #[serde(default)]
    name: Option<String>,
}

/// Validates short-lived Appwrite JWTs via `GET {endpoint}/account` without any API key.
pub struct AppwriteSocialAuthVerifier {
    endpoint: String,
    project_id: String,
    client: Client,
}

impl AppwriteSocialAuthVerifier {
    pub fn new(endpoint: String, project_id: String, timeout_secs: u64) -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(timeout_secs.max(1)))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            endpoint: endpoint.trim_end_matches('/').to_string(),
            project_id,
            client,
        }
    }

    #[cfg(test)]
    fn with_timeout(endpoint: String, project_id: String, timeout: Duration) -> Self {
        let client = Client::builder().timeout(timeout).build().unwrap();
        Self {
            endpoint: endpoint.trim_end_matches('/').to_string(),
            project_id,
            client,
        }
    }
}

#[async_trait]
impl SocialAuthVerifier for AppwriteSocialAuthVerifier {
    async fn verify_jwt(&self, jwt: &str) -> Result<SocialIdentity, SocialVerifyError> {
        let url = format!("{}/account", self.endpoint);
        let response = self
            .client
            .get(&url)
            .header("X-Appwrite-Project", &self.project_id)
            .header("X-Appwrite-JWT", jwt)
            .send()
            .await
            .map_err(|_| {
                tracing::warn!("appwrite account verification request failed");
                SocialVerifyError::ProviderUnavailable
            })?;

        let status = response.status();
        if status == StatusCode::UNAUTHORIZED {
            return Err(SocialVerifyError::InvalidJwt);
        }
        if !status.is_success() {
            tracing::warn!(status = status.as_u16(), "appwrite account verification returned error status");
            return Err(SocialVerifyError::ProviderUnavailable);
        }

        let body: AppwriteAccountResponse = response.json().await.map_err(|_| {
            tracing::warn!("appwrite account verification returned invalid json");
            SocialVerifyError::ProviderUnavailable
        })?;

        let display_name = body
            .name
            .map(|n| n.trim().to_string())
            .filter(|n| !n.is_empty());

        Ok(SocialIdentity {
            email: body.email,
            email_verified: body.email_verification,
            display_name,
        })
    }
}

/// Minimal authenticated read (`GET {endpoint}/users?queries[]=limit(1)`) to prevent
/// Appwrite Cloud Free inactivity pause. Never logs or returns `api_key`.
pub struct AppwriteKeepaliveClient {
    endpoint: String,
    project_id: String,
    api_key: String,
    client: Client,
}

impl AppwriteKeepaliveClient {
    pub fn new(endpoint: String, project_id: String, api_key: String, timeout_secs: u64) -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(timeout_secs.max(1)))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            endpoint: endpoint.trim_end_matches('/').to_string(),
            project_id,
            api_key,
            client,
        }
    }

    #[cfg(test)]
    fn with_timeout(
        endpoint: String,
        project_id: String,
        api_key: String,
        timeout: Duration,
    ) -> Self {
        let client = Client::builder().timeout(timeout).build().unwrap();
        Self {
            endpoint: endpoint.trim_end_matches('/').to_string(),
            project_id,
            api_key,
            client,
        }
    }
}

#[async_trait]
impl SocialAuthKeepalive for AppwriteKeepaliveClient {
    async fn ping(&self) -> Result<(), String> {
        let url = format!("{}/users?queries[]={LIMIT_ONE_QUERY_ENCODED}", self.endpoint);
        let response = self
            .client
            .get(&url)
            .header("X-Appwrite-Project", &self.project_id)
            .header("X-Appwrite-Key", &self.api_key)
            .send()
            .await
            .map_err(|_| "request failed".to_string())?;

        if response.status().is_success() {
            Ok(())
        } else {
            Err(format!("status {}", response.status().as_u16()))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::extract::RawQuery;
    use axum::http::HeaderMap;
    use axum::routing::get;
    use axum::{Json, Router};
    use serde_json::json;
    use tokio::net::TcpListener;

    async fn spawn_mock(app: Router) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });
        format!("http://{addr}/v1")
    }

    #[tokio::test]
    async fn verifier_handles_200_401_500_bad_json_and_timeout() {
        let app = Router::new().route(
            "/v1/account",
            get(|headers: HeaderMap| async move {
                let project = headers.get("x-appwrite-project").and_then(|v| v.to_str().ok());
                let jwt = headers.get("x-appwrite-jwt").and_then(|v| v.to_str().ok());
                if project != Some("proj-1") {
                    return (StatusCode::UNAUTHORIZED, Json(json!({ "message": "bad project" }))).into_response();
                }
                match jwt {
                    Some("good-jwt") => (
                        StatusCode::OK,
                        Json(json!({
                            "email": "Maria@Gmail.com",
                            "emailVerification": true,
                            "name": "  Maria Silva  "
                        })),
                    )
                        .into_response(),
                    Some("expired-jwt") => (StatusCode::UNAUTHORIZED, Json(json!({}))).into_response(),
                    Some("server-err") => (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({}))).into_response(),
                    Some("bad-json") => (StatusCode::OK, "not-json").into_response(),
                    Some("slow-jwt") => {
                        tokio::time::sleep(Duration::from_millis(300)).await;
                        (StatusCode::OK, Json(json!({ "email": "a@b.c" }))).into_response()
                    }
                    _ => (StatusCode::UNAUTHORIZED, Json(json!({}))).into_response(),
                }
            }),
        );
        use axum::response::IntoResponse;

        let endpoint = spawn_mock(app).await;
        let verifier = AppwriteSocialAuthVerifier::with_timeout(
            endpoint,
            "proj-1".into(),
            Duration::from_millis(120),
        );

        let ok = verifier.verify_jwt("good-jwt").await.unwrap();
        assert_eq!(ok.email, "Maria@Gmail.com");
        assert!(ok.email_verified);
        assert_eq!(ok.display_name.as_deref(), Some("Maria Silva"));

        assert_eq!(verifier.verify_jwt("expired-jwt").await, Err(SocialVerifyError::InvalidJwt));
        assert_eq!(verifier.verify_jwt("server-err").await, Err(SocialVerifyError::ProviderUnavailable));
        assert_eq!(verifier.verify_jwt("bad-json").await, Err(SocialVerifyError::ProviderUnavailable));
        assert_eq!(verifier.verify_jwt("slow-jwt").await, Err(SocialVerifyError::ProviderUnavailable));
    }

    #[tokio::test]
    async fn keepalive_handles_200_500_and_timeout_without_leaking_key() {
        use axum::response::IntoResponse;
        let secret = "super-secret-keepalive-key";
        let app = Router::new().route(
            "/v1/users",
            get(|headers: HeaderMap, RawQuery(query): RawQuery| async move {
                let key = headers.get("x-appwrite-key").and_then(|v| v.to_str().ok()).unwrap_or("");
                let has_limit = query
                    .as_deref()
                    .map(|q| q.contains("queries[]="))
                    .unwrap_or(false);
                if !has_limit {
                    return StatusCode::BAD_REQUEST.into_response();
                }
                match key {
                    "ok-key" => (StatusCode::OK, Json(json!({ "total": 1, "users": [] }))).into_response(),
                    "err-key" => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
                    "slow-key" => {
                        tokio::time::sleep(Duration::from_millis(300)).await;
                        StatusCode::OK.into_response()
                    }
                    _ => StatusCode::UNAUTHORIZED.into_response(),
                }
            }),
        );

        let endpoint = spawn_mock(app).await;

        let ok = AppwriteKeepaliveClient::with_timeout(
            endpoint.clone(),
            "proj-1".into(),
            "ok-key".into(),
            Duration::from_millis(120),
        );
        assert!(ok.ping().await.is_ok());

        let err = AppwriteKeepaliveClient::with_timeout(
            endpoint.clone(),
            "proj-1".into(),
            "err-key".into(),
            Duration::from_millis(120),
        );
        let msg = err.ping().await.unwrap_err();
        assert_eq!(msg, "status 500");
        assert!(!msg.contains("err-key"));

        let slow = AppwriteKeepaliveClient::with_timeout(
            endpoint.clone(),
            "proj-1".into(),
            "slow-key".into(),
            Duration::from_millis(100),
        );
        let timeout_msg = slow.ping().await.unwrap_err();
        assert_eq!(timeout_msg, "request failed");
        assert!(!timeout_msg.contains("slow-key"));

        let unauthorized = AppwriteKeepaliveClient::with_timeout(
            endpoint,
            "proj-1".into(),
            secret.into(),
            Duration::from_millis(120),
        );
        let unauth_msg = unauthorized.ping().await.unwrap_err();
        assert_eq!(unauth_msg, "status 401");
        assert!(!unauth_msg.contains(secret));
    }
}
