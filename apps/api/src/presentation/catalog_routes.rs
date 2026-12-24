//! Catalog routes: choir, notices, presentations, songs, storage usage and
//! trash purge. Merge with `build_router_with(state, catalog_routes(..))`.
//!
//! The ten legacy routes of Drive, Dropbox and Google import are not
//! registered: the router fallback answers `404` for them.

use std::sync::Arc;

use axum::routing::{get, patch, post};
use axum::{Extension, Router};

use super::handlers::{choir, members, notices, presentations, songs, storage};
use super::middleware::idempotency::idempotent;
use crate::di::data::DataServices;
use crate::di::AppState;

pub fn catalog_routes(state: &AppState, services: Arc<DataServices>) -> Router<AppState> {
    Router::new()
        .route("/api/choir", get(choir::get).post(choir::update).patch(choir::update))
        .route(
            "/api/notices",
            idempotent(post(notices::save), state.clone())
                .get(notices::list)
                .delete(notices::delete),
        )
        .route(
            "/api/presentations",
            idempotent(post(presentations::save), state.clone())
                .get(presentations::list)
                .delete(presentations::delete),
        )
        .route("/api/songs", idempotent(post(songs::save), state.clone()).get(songs::list))
        .route("/api/songs/{id}", get(songs::get).patch(songs::patch).delete(songs::trash))
        .route("/api/storage/usage", get(storage::usage))
        .route("/api/trash/purge", post(storage::purge))
        .route("/api/members", get(members::list).post(members::create))
        .route("/api/members/{id}", patch(members::update_role).delete(members::delete))
        .layer(Extension(services))
}
