//! Direct-to-Blob file routes:
//! - `POST /api/songs/{id}/files/authorize`
//! - `POST /api/songs/{id}/files/confirm` (requires `Idempotency-Key`)
//! - `GET  /api/files/{key}/url`
//! - `DELETE /api/songs/{id}/files/{fileId}` (optional `Idempotency-Key`)
//!
//! Legacy multipart upload (`POST /api/songs/{id}/files`) and streaming download
//! (`GET /api/files/{key}`) are removed so file bytes never cross the API.

use axum::extract::{Extension, Path};
use axum::http::{HeaderMap, HeaderName, StatusCode};
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::application::file_service::{
    AttachError, Audience, AuthorizeInput, ConfirmInput, FileAccessError,
};
use crate::di::files::FilesModule;
use crate::di::AppState;
use crate::domain::session::Role;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, RequireConductor};
use crate::presentation::middleware::idempotency::{idempotent, IDEMPOTENCY_HEADER};

pub fn routes(state: &AppState, files: FilesModule) -> Router<AppState> {
    Router::new()
        .route("/api/files/{key}/url", get(get_download_url))
        .route("/api/songs/{id}/files/authorize", post(authorize_upload))
        .route(
            "/api/songs/{id}/files/confirm",
            idempotent(post(confirm_upload), state.clone()),
        )
        .route(
            "/api/songs/{id}/files/{file_id}",
            idempotent(delete(delete_file), state.clone()),
        )
        .layer(Extension(files))
}

fn file_error(error: FileAccessError) -> ApiError {
    match error {
        // The same 401 for a blocked file and for a key that does not exist.
        FileAccessError::Denied => ApiError::unauthorized(),
        FileAccessError::NotFound => ApiError::new(StatusCode::NOT_FOUND, "File not found"),
        FileAccessError::Repository(e) => ApiError::from(e),
    }
}

fn attach_error(error: AttachError) -> ApiError {
    match error {
        AttachError::Invalid(message) => ApiError::bad_request(message),
        AttachError::UnsupportedMediaType => {
            ApiError::new(StatusCode::UNSUPPORTED_MEDIA_TYPE, "Unsupported file media type")
        }
        AttachError::TooLarge => ApiError::payload_too_large(),
        AttachError::SongNotFound(id) => ApiError::new(StatusCode::NOT_FOUND, &format!("Song not found: {id}")),
        AttachError::FileNotFound => ApiError::new(StatusCode::NOT_FOUND, "File not found"),
        AttachError::Repository(e) => ApiError::from(e),
    }
}

// ------------------------------------------------------------------ GET url

async fn get_download_url(
    AuthenticatedSession(session): AuthenticatedSession,
    Extension(files): Extension<FilesModule>,
    Path(key): Path<String>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let audience = if session.role == Role::Conductor && session.mode == Role::Conductor {
        Audience::Conductor
    } else {
        Audience::Chorister
    };
    let cred = files.service.issue_download(&key, audience).await.map_err(file_error)?;
    Ok((
        StatusCode::OK,
        Json(json!({
            "url": cred.url,
            "expiresAt": cred.expires_at,
        })),
    ))
}

// ---------------------------------------------------------- POST authorize

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AuthorizeRequest {
    #[serde(rename = "type")]
    kind: String,
    #[serde(default)]
    label: String,
    #[serde(default)]
    voice_id: Option<String>,
    #[serde(default)]
    replace: Option<String>,
    #[serde(default)]
    duration_sec: Option<f64>,
    file_name: String,
    #[serde(default)]
    mime_type: String,
    size_bytes: u64,
    #[serde(default)]
    key_prefix: Option<String>,
}

async fn authorize_upload(
    RequireConductor(session): RequireConductor,
    Extension(files): Extension<FilesModule>,
    Path(song_id): Path<String>,
    Json(body): Json<AuthorizeRequest>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let cred = files
        .service
        .authorize_upload(AuthorizeInput {
            song_id,
            kind: body.kind,
            label: body.label,
            voice_id: body.voice_id,
            replace: body.replace,
            duration_sec: body.duration_sec,
            file_name: body.file_name,
            declared_mime: body.mime_type,
            size_bytes: body.size_bytes,
            created_by: session.email,
            key_prefix: body.key_prefix,
        })
        .await
        .map_err(attach_error)?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "key": cred.key,
            "uploadUrl": cred.upload_url,
            "uploadToken": cred.upload_token,
            "headers": cred.headers,
            "expiresAt": cred.expires_at,
        })),
    ))
}

// ------------------------------------------------------------ POST confirm

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ConfirmRequest {
    key: String,
    #[serde(rename = "type", default)]
    kind: Option<String>,
    #[serde(default)]
    label: Option<String>,
    #[serde(default)]
    voice_id: Option<String>,
    #[serde(default)]
    file_id: Option<String>,
    #[serde(default)]
    replace: Option<String>,
    #[serde(default)]
    duration_sec: Option<f64>,
    #[serde(default)]
    file_name: Option<String>,
    #[serde(default)]
    mime_type: Option<String>,
}

async fn confirm_upload(
    RequireConductor(_): RequireConductor,
    Extension(files): Extension<FilesModule>,
    Path(song_id): Path<String>,
    headers: HeaderMap,
    Json(body): Json<ConfirmRequest>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    if !headers.contains_key(HeaderName::from_static(IDEMPOTENCY_HEADER)) {
        return Err(ApiError::bad_request("Idempotency-Key header is required"));
    }
    let song = files
        .service
        .confirm_upload(ConfirmInput {
            song_id,
            key: body.key,
            kind: body.kind,
            label: body.label,
            voice_id: body.voice_id,
            file_id: body.file_id,
            replace: body.replace,
            duration_sec: body.duration_sec,
            file_name: body.file_name,
            declared_mime: body.mime_type,
        })
        .await
        .map_err(attach_error)?;
    Ok((StatusCode::OK, Json(json!({ "song": song }))))
}

// ------------------------------------------------------------------ DELETE

async fn delete_file(
    RequireConductor(_): RequireConductor,
    Extension(files): Extension<FilesModule>,
    Path((song_id, file_id)): Path<(String, String)>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let song = files.service.delete_file(&song_id, &file_id).await.map_err(attach_error)?;
    Ok((StatusCode::OK, Json(json!({ "song": song }))))
}
