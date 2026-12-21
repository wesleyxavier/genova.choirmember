use axum::extract::State;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;

use crate::di::AppState;
use crate::presentation::error::ApiError;

pub async fn health() -> Json<serde_json::Value> {
    Json(json!({ "status": "ok" }))
}

/// Public runtime config for the SPA. It never carries secrets.
pub async fn runtime_config(State(state): State<AppState>) -> Json<serde_json::Value> {
    let social_auth = match state.config.appwrite.as_ref() {
        Some(aw) => json!({
            "enabled": true,
            "endpoint": aw.endpoint,
            "projectId": aw.project_id,
        }),
        None => json!({
            "enabled": false,
            "endpoint": serde_json::Value::Null,
            "projectId": serde_json::Value::Null,
        }),
    };
    Json(json!({
        "apiBaseUrl": state.config.api_base_url,
        "defaultCoralSlug": state.config.default_coral_slug,
        "socialAuth": social_auth,
    }))
}

pub async fn api_not_found() -> Response {
    ApiError::not_found().into_response()
}

