use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::Query;
use axum::http::StatusCode;
use axum::{Extension, Json};
use serde::Deserialize;
use serde_json::{json, Number, Value};

use super::catalog_common::{conductor_view, dates_input, double_option, field_input, query_choir_id, string_only};
use super::notices::{check_id, required_id};
use crate::application::catalog::presentation_service::PresentationInput;
use crate::di::data::DataServices;
use crate::domain::catalog::patch::Patch;
use crate::domain::catalog::presentation::PresentationSongRef;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, JsonBody, RequireConductor};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PresentationBody {
    id: Option<String>,
    choir_id: Option<String>,
    name: Option<Value>,
    status: Option<String>,
    order: Option<Number>,
    #[serde(default, deserialize_with = "double_option")]
    drive_url: Option<Option<String>>,
    published: Option<bool>,
    songs: Option<Vec<PresentationSongRef>>,
    #[serde(default, deserialize_with = "double_option")]
    date: Option<Option<Value>>,
    #[serde(default, deserialize_with = "double_option")]
    dates: Option<Option<Value>>,
    #[serde(default, deserialize_with = "double_option")]
    time: Option<Option<Value>>,
    #[serde(default, deserialize_with = "double_option")]
    active_from: Option<Option<Value>>,
    #[serde(default, deserialize_with = "double_option")]
    active_until: Option<Option<Value>>,
}

/// `GET /api/presentations`: any session. `audience=chorister` forces the chorister view.
pub async fn list(
    Extension(data): Extension<Arc<DataServices>>,
    AuthenticatedSession(session): AuthenticatedSession,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<Value>, ApiError> {
    let presentations = data
        .presentations
        .list(&query_choir_id(&query), conductor_view(&session, &query))
        .await?;
    Ok(Json(json!({ "presentations": presentations })))
}

/// `POST /api/presentations`: conductor only. `201` when created, `200` when the id existed.
pub async fn save(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    JsonBody(body): JsonBody<PresentationBody>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    check_id(body.id.as_deref())?;
    let input = PresentationInput {
        id: body.id,
        choir_id: body.choir_id,
        name: string_only(body.name),
        status: body.status,
        order: body.order,
        drive_url: Patch::from(body.drive_url),
        published: body.published,
        songs: body.songs,
        date: field_input(body.date),
        dates: dates_input(body.dates),
        time: field_input(body.time),
        active_from: field_input(body.active_from),
        active_until: field_input(body.active_until),
    };
    let (presentation, created) = data.presentations.save(input).await?;
    let status = if created { StatusCode::CREATED } else { StatusCode::OK };
    Ok((status, Json(json!({ "presentation": presentation }))))
}

/// `DELETE /api/presentations?id=`: conductor only. Idempotent. Songs are not touched.
pub async fn delete(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<Value>, ApiError> {
    let id = required_id(&query, "Presentation id is required")?;
    let deleted = data.presentations.delete(&id).await?;
    Ok(Json(json!({ "id": id, "deleted": deleted })))
}
