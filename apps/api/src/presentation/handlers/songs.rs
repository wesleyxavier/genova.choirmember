use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::{Path, Query};
use axum::http::StatusCode;
use axum::{Extension, Json};
use serde::Deserialize;
use serde_json::{json, Value};

use super::catalog_common::{conductor_view, double_option, field_input, is_conductor_session, query_choir_id, string_only};
use super::notices::check_id;
use crate::application::catalog::song_service::{ConductorSongFilter, SongInput};
use crate::di::data::DataServices;
use crate::domain::catalog::patch::Patch;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, JsonBody, RequireConductor};

/// Body of `POST /api/songs`. A `files` field is accepted and ignored: files
/// are only written by `POST /api/songs/{id}/files`.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SongBody {
    id: Option<String>,
    choir_id: Option<String>,
    presentation_id: Option<String>,
    title: Option<Value>,
    #[serde(default, deserialize_with = "double_option")]
    note: Option<Option<String>>,
    published: Option<bool>,
    status: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    active_from: Option<Option<Value>>,
    #[serde(default, deserialize_with = "double_option")]
    active_until: Option<Option<Value>>,
}

#[derive(Debug, Deserialize)]
pub struct SongPatchBody {
    action: Option<String>,
}

fn flag(query: &HashMap<String, String>, name: &str) -> bool {
    query.get(name).map(String::as_str) == Some("true")
}

/// `GET /api/songs`: any session. A chorister (or `audience=chorister`) gets
/// the readable songs with active files only. The conductor gets every song,
/// the trash left out unless `includeTrash` or `trashOnly` is `true`.
pub async fn list(
    Extension(data): Extension<Arc<DataServices>>,
    AuthenticatedSession(session): AuthenticatedSession,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<Value>, ApiError> {
    let choir_id = query_choir_id(&query);
    let songs = if conductor_view(&session, &query) {
        let filter = ConductorSongFilter {
            trash_only: flag(&query, "trashOnly"),
            include_trash: flag(&query, "includeTrash"),
        };
        data.songs.list_for_conductor(&choir_id, filter).await?
    } else {
        data.songs.list_for_chorister(&choir_id, flag(&query, "onlyActive")).await?
    };
    Ok(Json(json!({ "songs": songs })))
}

/// `GET /api/songs/{id}`: any session. A chorister only gets a readable song.
pub async fn get(
    Extension(data): Extension<Arc<DataServices>>,
    AuthenticatedSession(session): AuthenticatedSession,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let song = data.songs.get(&id, is_conductor_session(&session)).await?;
    Ok(Json(json!({ "song": song })))
}

/// `POST /api/songs`: conductor only. `201` when created, `200` when the id existed.
pub async fn save(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    JsonBody(body): JsonBody<SongBody>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    check_id(body.id.as_deref())?;
    let input = SongInput {
        id: body.id,
        choir_id: body.choir_id,
        presentation_id: body.presentation_id,
        title: string_only(body.title),
        note: Patch::from(body.note),
        published: body.published,
        status: body.status,
        active_from: field_input(body.active_from),
        active_until: field_input(body.active_until),
    };
    let (song, created) = data.songs.save(input).await?;
    let status = if created { StatusCode::CREATED } else { StatusCode::OK };
    Ok((status, Json(json!({ "song": song }))))
}

/// `DELETE /api/songs/{id}`: conductor only. Soft delete (trash for 30 days).
pub async fn trash(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let song = data.songs.trash(&id).await?;
    Ok(Json(json!({ "song": song })))
}

/// `PATCH /api/songs/{id}` with `{"action":"restore"}`: conductor only.
pub async fn patch(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    Path(id): Path<String>,
    JsonBody(body): JsonBody<SongPatchBody>,
) -> Result<Json<Value>, ApiError> {
    match body.action.as_deref() {
        Some("restore") => {
            let song = data.songs.restore(&id).await?;
            Ok(Json(json!({ "song": song })))
        }
        _ => Err(ApiError::bad_request("Unsupported action")),
    }
}
