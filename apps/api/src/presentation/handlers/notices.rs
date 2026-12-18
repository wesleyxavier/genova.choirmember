use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::Query;
use axum::http::StatusCode;
use axum::{Extension, Json};
use serde::Deserialize;
use serde_json::{json, Value};

use super::catalog_common::{is_conductor_session, lenient_text, query_choir_id};
use crate::application::catalog::notice_service::NoticeInput;
use crate::di::data::DataServices;
use crate::domain::catalog::MAX_ID_LENGTH;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, JsonBody, RequireConductor};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoticeBody {
    id: Option<String>,
    choir_id: Option<String>,
    text: Option<Value>,
    active: Option<bool>,
}

/// `GET /api/notices`: any session. A chorister only gets active notices.
pub async fn list(
    Extension(data): Extension<Arc<DataServices>>,
    AuthenticatedSession(session): AuthenticatedSession,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<Value>, ApiError> {
    let notices = data
        .notices
        .list(&query_choir_id(&query), is_conductor_session(&session))
        .await?;
    Ok(Json(json!({ "notices": notices })))
}

/// `POST /api/notices`: conductor only. `201` when created, `200` when the id existed.
pub async fn save(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    JsonBody(body): JsonBody<NoticeBody>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    check_id(body.id.as_deref())?;
    let input = NoticeInput {
        id: body.id,
        choir_id: body.choir_id,
        text: lenient_text(body.text),
        active: body.active,
    };
    let (notice, created) = data.notices.save(input).await?;
    let status = if created { StatusCode::CREATED } else { StatusCode::OK };
    Ok((status, Json(json!({ "notice": notice }))))
}

/// `DELETE /api/notices?id=`: conductor only. Idempotent.
pub async fn delete(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<Value>, ApiError> {
    let id = required_id(&query, "Notice id is required")?;
    let deleted = data.notices.delete(&id).await?;
    Ok(Json(json!({ "id": id, "deleted": deleted })))
}

pub(super) fn check_id(id: Option<&str>) -> Result<(), ApiError> {
    match id {
        Some(id) if id.chars().count() > MAX_ID_LENGTH => Err(ApiError::bad_request("Invalid id")),
        _ => Ok(()),
    }
}

pub(super) fn required_id(query: &HashMap<String, String>, message: &str) -> Result<String, ApiError> {
    match query.get("id").map(|v| v.trim()).filter(|v| !v.is_empty()) {
        Some(id) => Ok(id.to_string()),
        None => Err(ApiError::bad_request(message)),
    }
}
