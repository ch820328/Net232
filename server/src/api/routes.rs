use axum::{routing::post, Router};
use super::handlers::sync::{sync_handler, AppState};

pub fn api_router(state: AppState) -> Router {
    Router::new()
        .route("/api/sync", post(sync_handler))
        .with_state(state)
}
