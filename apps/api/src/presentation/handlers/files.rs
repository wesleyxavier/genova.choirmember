//! `GET /api/files/{key}` and `POST /api/songs/{id}/files`.

use axum::body::Body;
use axum::extract::multipart::{Field, Multipart, MultipartError, MultipartRejection};
use axum::extract::{Extension, Path, Request};
use axum::http::{header, HeaderMap, HeaderName, HeaderValue, StatusCode};
use axum::middleware::{from_fn, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use bytes::BytesMut;
use serde_json::{json, Value};

use crate::application::file_service::{Audience, AttachError, AttachInput, FileAccessError};
use crate::di::files::FilesModule;
use crate::di::AppState;
use crate::domain::files::{parse_byte_range, RangeOutcome, DEFAULT_MIME_TYPE, MAX_FILE_BYTES};
use crate::domain::session::Role;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, RequireConductor};
use crate::presentation::middleware::idempotency::{idempotent, IDEMPOTENCY_HEADER};
use crate::presentation::router::{upload_body_limit, UPLOAD_BODY_LIMIT};

/// Longest accepted text field of the upload form.
const MAX_TEXT_FIELD_BYTES: usize = 4 * 1024;

/// The routes of this module. One `.merge(...)` in the composition root.
pub fn routes(state: &AppState, files: FilesModule) -> Router<AppState> {
    Router::new()
        .route("/api/files/{key}", get(get_file))
        .route(
            "/api/songs/{id}/files",
            idempotent(post(upload_file), state.clone())
                .layer(upload_body_limit())
                .layer(from_fn(reject_oversized_content_length)),
        )
        .layer(Extension(files))
}

/// Refuses an upload that declares a body over the limit before anything is buffered.
async fn reject_oversized_content_length(request: Request, next: Next) -> Response {
    let declared = request
        .headers()
        .get(header::CONTENT_LENGTH)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse::<u64>().ok());
    if declared.is_some_and(|length| length > UPLOAD_BODY_LIMIT as u64) {
        return ApiError::payload_too_large().into_response();
    }
    next.run(request).await
}

// ------------------------------------------------------------------ GET

/// `encodeURIComponent`, to match the legacy `Content-Disposition`.
fn percent_encode_component(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || b"-_.!~*'()".contains(&byte) {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

fn header_value(value: &str, fallback: &'static str) -> HeaderValue {
    HeaderValue::from_str(value).unwrap_or_else(|_| HeaderValue::from_static(fallback))
}

fn file_error(error: FileAccessError) -> ApiError {
    match error {
        // The same 401 for a blocked file and for a key that does not exist.
        FileAccessError::Denied => ApiError::unauthorized(),
        FileAccessError::NotFound => ApiError::new(StatusCode::NOT_FOUND, "File not found"),
        FileAccessError::Repository(e) => ApiError::from(e),
    }
}

async fn get_file(
    AuthenticatedSession(session): AuthenticatedSession,
    Extension(files): Extension<FilesModule>,
    Path(key): Path<String>,
    headers: HeaderMap,
) -> Result<Response, ApiError> {
    let audience =
        if session.role == Role::Conductor && session.mode == Role::Conductor { Audience::Conductor } else { Audience::Chorister };
    let meta = files.service.stat(&key, audience).await.map_err(file_error)?;

    let mut builder = Response::builder()
        .header(header::CONTENT_TYPE, header_value(&meta.mime_type, DEFAULT_MIME_TYPE))
        .header(
            header::CONTENT_DISPOSITION,
            header_value(
                &format!("inline; filename*=UTF-8''{}", percent_encode_component(&meta.file_name)),
                "inline",
            ),
        )
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .header(header::CACHE_CONTROL, "private, no-store")
        .header(header::ACCEPT_RANGES, "bytes");

    let range = parse_byte_range(headers.get(header::RANGE).and_then(|v| v.to_str().ok()), meta.size);
    let (status, selected) = match range {
        RangeOutcome::Unsatisfiable => {
            let response = builder
                .status(StatusCode::RANGE_NOT_SATISFIABLE)
                .header(header::CONTENT_RANGE, format!("bytes */{}", meta.size))
                .body(Body::empty())
                .map_err(|e| ApiError::internal(&e))?;
            return Ok(response);
        }
        RangeOutcome::Partial(r) => {
            builder = builder
                .header(header::CONTENT_LENGTH, r.byte_len())
                .header(header::CONTENT_RANGE, format!("bytes {}-{}/{}", r.start, r.end, meta.size));
            (StatusCode::PARTIAL_CONTENT, Some(r))
        }
        RangeOutcome::Full => {
            builder = builder.header(header::CONTENT_LENGTH, meta.size);
            (StatusCode::OK, None)
        }
    };

    let stream = files.service.read(&key, selected).await.map_err(file_error)?;
    builder.status(status).body(Body::from_stream(stream)).map_err(|e| ApiError::internal(&e))
}

// ----------------------------------------------------------------- POST

/// Everything the form can carry. Text fields stay small; the file is bounded.
#[derive(Default)]
struct UploadForm {
    kind: Option<String>,
    label: Option<String>,
    voice_id: Option<String>,
    file_id: Option<String>,
    replace: Option<String>,
    duration_sec: Option<String>,
    file: Option<UploadedFile>,
}

struct UploadedFile {
    name: String,
    mime: String,
    content: BytesMut,
}

fn multipart_error(error: MultipartError) -> ApiError {
    if error.status() == StatusCode::PAYLOAD_TOO_LARGE {
        ApiError::payload_too_large()
    } else {
        ApiError::bad_request("Invalid multipart payload")
    }
}

/// Reads a part chunk by chunk and stops as soon as it passes `max`.
/// `Ok(None)` means the part is over the limit.
async fn read_limited(field: &mut Field<'_>, max: usize) -> Result<Option<BytesMut>, ApiError> {
    let mut buffer = BytesMut::new();
    while let Some(chunk) = field.chunk().await.map_err(multipart_error)? {
        if buffer.len() + chunk.len() > max {
            return Ok(None);
        }
        buffer.extend_from_slice(&chunk);
    }
    Ok(Some(buffer))
}

async fn read_form(mut multipart: Multipart) -> Result<UploadForm, ApiError> {
    let mut form = UploadForm::default();
    while let Some(mut field) = multipart.next_field().await.map_err(multipart_error)? {
        let name = field.name().unwrap_or("").to_string();
        if name == "file" {
            let Some(file_name) = field.file_name().map(str::to_string) else { continue };
            if form.file.is_some() {
                continue;
            }
            let mime = field.content_type().unwrap_or("").to_string();
            // The cut happens while streaming: nothing past the limit is read,
            // and nothing is written to the store here.
            let Some(content) = read_limited(&mut field, MAX_FILE_BYTES).await? else {
                return Err(ApiError::payload_too_large());
            };
            form.file = Some(UploadedFile { name: file_name, mime, content });
            continue;
        }
        let slot = match name.as_str() {
            "type" => &mut form.kind,
            "label" => &mut form.label,
            "voiceId" => &mut form.voice_id,
            "fileId" => &mut form.file_id,
            "replace" => &mut form.replace,
            "durationSec" => &mut form.duration_sec,
            _ => continue,
        };
        let bytes = read_limited(&mut field, MAX_TEXT_FIELD_BYTES)
            .await?
            .ok_or_else(|| ApiError::bad_request("Invalid multipart payload"))?;
        let text = String::from_utf8(bytes.to_vec()).map_err(|_| ApiError::bad_request("Invalid multipart payload"))?;
        // Like the legacy `textField`: an empty value counts as absent.
        *slot = (!text.is_empty()).then_some(text);
    }
    Ok(form)
}

fn attach_error(error: AttachError) -> ApiError {
    match error {
        AttachError::Invalid(message) => ApiError::bad_request(message),
        AttachError::UnsupportedMediaType => {
            ApiError::new(StatusCode::UNSUPPORTED_MEDIA_TYPE, "Unsupported file media type")
        }
        AttachError::TooLarge => ApiError::payload_too_large(),
        AttachError::SongNotFound(id) => ApiError::new(StatusCode::NOT_FOUND, &format!("Song not found: {id}")),
        AttachError::Repository(e) => ApiError::from(e),
    }
}

async fn upload_file(
    RequireConductor(_): RequireConductor,
    Extension(files): Extension<FilesModule>,
    Path(song_id): Path<String>,
    headers: HeaderMap,
    multipart: Result<Multipart, MultipartRejection>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    if !headers.contains_key(HeaderName::from_static(IDEMPOTENCY_HEADER)) {
        return Err(ApiError::bad_request("Idempotency-Key header is required"));
    }
    let multipart = multipart.map_err(|_| ApiError::bad_request("Invalid multipart payload"))?;
    let form = read_form(multipart).await?;
    let Some(file) = form.file else {
        return Err(ApiError::bad_request("File is required"));
    };

    let song = files
        .service
        .attach(AttachInput {
            song_id,
            kind: form.kind.unwrap_or_default(),
            label: form.label.unwrap_or_default(),
            voice_id: form.voice_id,
            file_id: form.file_id,
            replace: form.replace,
            duration_sec: form.duration_sec.and_then(|d| d.trim().parse::<f64>().ok()),
            file_name: file.name,
            declared_mime: file.mime,
            content: file.content.freeze(),
        })
        .await
        .map_err(attach_error)?;
    Ok((StatusCode::CREATED, Json(json!({ "song": song }))))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn content_disposition_encoding_matches_encode_uri_component() {
        assert_eq!(percent_encode_component("Amazing Grace.pdf"), "Amazing%20Grace.pdf");
        assert_eq!(percent_encode_component("ação (1).mp3"), "a%C3%A7%C3%A3o%20(1).mp3");
        assert_eq!(percent_encode_component("a\"b;c"), "a%22b%3Bc");
    }
}
