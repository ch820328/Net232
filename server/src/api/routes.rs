use axum::{routing::post, Router};
use tower_http::cors::{Any, CorsLayer};
use super::handlers::sync::{sync_handler, AppState};

pub fn api_router(state: AppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    Router::new()
        .route("/api/sync", post(sync_handler))
        .layer(cors)
        .with_state(state)
}
