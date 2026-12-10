mod config;
mod models;

use axum::{Json, Router, extract::State, http::StatusCode, response::IntoResponse, routing::get};

use mongodb::bson::doc;
use serde_json::json;
use std::env;

use config::database::{DatabaseState, connect_database};

async fn health(State(state): State<DatabaseState>) -> impl IntoResponse {
    let result = state
        .database
        .run_command(doc! {
            "ping": 1
        })
        .await;

    match result {
        Ok(_) => (
            StatusCode::OK,
            Json(json!({
                "success": true,
                "message": "OK",
                "database": {
                    "connected": true,
                    "name": state.database.name()
                }
            })),
        ),

        Err(_) => (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(json!({
                "success": false,
                "message": "Database unavailable",
                "database": {
                    "connected": false
                }
            })),
        ),
    }
}

async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("Failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("Failed to install SIGTERM handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }

    println!("Shutting down Rust API...");
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();

    let host = env::var("HOST").unwrap_or_else(|_| String::from("127.0.0.1"));

    let port = env::var("PORT").unwrap_or_else(|_| String::from("3002"));

    let address = format!("{}:{}", host, port);

    let state = connect_database().await?;

    let app = Router::new()
        .route("/health", get(health))
        .with_state(state.clone());

    let listener = tokio::net::TcpListener::bind(&address).await?;

    println!("Rust API running at http://{}", address);

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    state.client.shutdown().await;

    println!("MongoDB disconnected");

    Ok(())
}
