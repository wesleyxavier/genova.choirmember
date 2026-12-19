use std::sync::Arc;

use axum::body::Bytes;
use axum::{Extension, Json};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::application::catalog::storage_service::PurgeRequest;
use crate::di::data::DataServices;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{parse_json_body, RequireConductor};

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PurgeBody {
    ids: Option<Vec<String>>,
    purge_expired: Option<bool>,
    choir_id: Option<String>,
}

/// `GET /api/storage/usage`: conductor only. Informative: nothing is blocked.
pub async fn usage(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
) -> Result<Json<Value>, ApiError> {
    let usage = data.storage.usage().await?;
    Ok(Json(json!({
        "totalBytes": usage.total_bytes,
        "limitBytes": usage.limit_bytes,
        "warnPercent": usage.warn_percent,
    })))
}

/// `POST /api/trash/purge`: conductor only. The body is optional.
pub async fn purge(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    body: Bytes,
) -> Result<Json<Value>, ApiError> {
    let parsed: PurgeBody = if body.iter().all(u8::is_ascii_whitespace) {
        PurgeBody::default()
    } else {
        parse_json_body(&body)?
    };
    let request = PurgeRequest {
        ids: parsed.ids.unwrap_or_default(),
        purge_expired: parsed.purge_expired.unwrap_or(false),
        choir_id: parsed.choir_id,
    };
    let purged = data.storage.purge(request).await?;
    Ok(Json(json!({ "purgedCount": purged.len(), "purgedIds": purged })))
}
