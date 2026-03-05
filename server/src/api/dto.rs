use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

/// The request body from WatermelonDB's sync protocol: `synchronize({ pullChanges, pushChanges })`
/// The client calls POST /api/sync with this body during push phase.
#[derive(Debug, Deserialize)]
pub struct SyncRequest {
    /// Timestamp of the last successful pull (milliseconds epoch)
    pub last_pulled_at: Option<i64>,
    /// Client-side changes to push to the server
    pub changes: Option<SyncChanges>,
}

/// WatermelonDB changes object: a map of table name → TableChanges
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SyncChanges {
    #[serde(flatten)]
    pub tables: HashMap<String, TableChanges>,
}

/// Changes for a single table
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TableChanges {
    pub created: Vec<Value>,
    pub updated: Vec<Value>,
    pub deleted: Vec<String>,
}

/// The response returned to WatermelonDB after a pull
#[derive(Debug, Serialize)]
pub struct SyncPullResponse {
    pub changes: SyncChanges,
    pub timestamp: i64,
    /// Optional market data for the frontend (SMCI, FX, etc.)
    pub market_data: Option<crate::core::market::MarketData>,
}
