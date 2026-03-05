mod core;
mod api;

use api::handlers::sync::AppState;
use api::routes::api_router;
use deadpool_redis::{Config as RedisConfig, Runtime};
use dotenvy::dotenv;
use sqlx::postgres::PgPoolOptions;
use std::env;

#[tokio::main]
async fn main() {
    dotenv().ok();

    // ── PostgreSQL Pool ────────────────────────────────────────────────────────
    let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await
        .expect("Failed to connect to PostgreSQL");

    println!("✅ Connected to PostgreSQL");

    // Run migrations automatically on startup
    sqlx::migrate!("./migrations")
        .run(&db)
        .await
        .expect("Failed to run database migrations");

    println!("✅ Database migrations complete");

    // ── Redis Pool ─────────────────────────────────────────────────────────────
    let redis_url = env::var("REDIS_URL").expect("REDIS_URL must be set");
    let redis_cfg = RedisConfig::from_url(redis_url);
    let redis = redis_cfg
        .create_pool(Some(Runtime::Tokio1))
        .expect("Failed to create Redis pool");

    println!("✅ Connected to Redis");

    // ── Axum Server ───────────────────────────────────────────────────────────
    let state = AppState { db, redis };
    let app = api_router(state);

    let port = env::var("PORT").unwrap_or_else(|_| "11000".to_string());
    let addr = format!("0.0.0.0:{}", port);
    println!("🚀 Net232 Server listening on {}", addr);

    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
