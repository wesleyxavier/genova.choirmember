use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::Query;
use axum::{Extension, Json};
use serde::Deserialize;
use serde_json::{json, Value};

use super::catalog_common::{double_option, query_choir_id};
use crate::di::data::DataServices;
use crate::domain::catalog::choir::{ChoirPatch, ChoirVoice};
use crate::domain::catalog::resolve_choir_id;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, JsonBody, RequireConductor};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChoirBody {
    choir_id: Option<String>,
    name: Option<String>,
    church: Option<String>,
    regente_name: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    conductor_note: Option<Option<String>>,
    voices: Option<Vec<ChoirVoice>>,
}

/// `GET /api/choir`: any session. The default choir is created on first read.
pub async fn get(
    Extension(data): Extension<Arc<DataServices>>,
    AuthenticatedSession(_): AuthenticatedSession,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<Value>, ApiError> {
    let choir = data.choirs.get_or_create(&query_choir_id(&query)).await?;
    Ok(Json(json!({ "choir": choir })))
}

/// `POST` and `PATCH /api/choir`: conductor only. Partial update of the profile.
pub async fn update(
    Extension(data): Extension<Arc<DataServices>>,
    RequireConductor(_): RequireConductor,
    JsonBody(body): JsonBody<ChoirBody>,
) -> Result<Json<Value>, ApiError> {
    let choir_id = resolve_choir_id(body.choir_id.as_deref());
    let patch = ChoirPatch {
        name: body.name,
        church: body.church,
        regente_name: body.regente_name,
        conductor_note: body.conductor_note,
        voices: body.voices,
    };
    let choir = data.choirs.update_profile(&choir_id, patch).await?;
    Ok(Json(json!({ "choir": choir })))
}
