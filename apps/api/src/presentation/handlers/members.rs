//! Conductor-only allowlist management handlers: `/api/members` and `/api/members/{id}`.

use std::sync::Arc;

use axum::extract::{Extension, Path};
use axum::http::StatusCode;
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};

use crate::application::member_service::MemberError;
use crate::di::data::DataServices;
use crate::domain::catalog::DEFAULT_CHOIR_ID;
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{JsonBody, RequireConductor};

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateMemberRequest {
    email: String,
    role: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UpdateMemberRoleRequest {
    role: String,
}

impl From<MemberError> for ApiError {
    fn from(value: MemberError) -> Self {
        match value {
            MemberError::InvalidEmail(msg) => ApiError::bad_request(msg),
            MemberError::InvalidRole => ApiError::bad_request("role must be 'conductor' or 'chorister'"),
            MemberError::EmailExists => ApiError::with_body(
                StatusCode::CONFLICT,
                json!({ "code": "EMAIL_EXISTS", "error": "Member email already exists" }),
            ),
            MemberError::NotFound => ApiError::not_found(),
            MemberError::LastConductor(msg) => ApiError::with_body(
                StatusCode::CONFLICT,
                json!({ "code": "LAST_CONDUCTOR", "error": msg }),
            ),
            MemberError::Repository(e) => ApiError::from(e),
        }
    }
}

pub async fn list(
    RequireConductor(_): RequireConductor,
    Extension(services): Extension<Arc<DataServices>>,
) -> Result<Json<Value>, ApiError> {
    let members = services.members.list(DEFAULT_CHOIR_ID).await?;
    Ok(Json(json!({ "members": members })))
}

pub async fn create(
    RequireConductor(_): RequireConductor,
    Extension(services): Extension<Arc<DataServices>>,
    JsonBody(body): JsonBody<CreateMemberRequest>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let member = services
        .members
        .create(DEFAULT_CHOIR_ID, &body.email, &body.role)
        .await?;
    Ok((StatusCode::CREATED, Json(serde_json::to_value(member).unwrap_or(Value::Null))))
}

pub async fn update_role(
    RequireConductor(_): RequireConductor,
    Extension(services): Extension<Arc<DataServices>>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody<UpdateMemberRoleRequest>,
) -> Result<Json<Value>, ApiError> {
    let member = services
        .members
        .update_role(DEFAULT_CHOIR_ID, &id, &body.role)
        .await?;
    Ok(Json(serde_json::to_value(member).unwrap_or(Value::Null)))
}

pub async fn delete(
    RequireConductor(_): RequireConductor,
    Extension(services): Extension<Arc<DataServices>>,
    Path(id): Path<String>,
) -> Result<StatusCode, ApiError> {
    services.members.delete(DEFAULT_CHOIR_ID, &id).await?;
    Ok(StatusCode::NO_CONTENT)
}
