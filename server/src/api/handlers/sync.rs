use axum::{
    extract::State,
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use deadpool_redis::Pool as RedisPool;
use serde_json::{json, Value};
use sqlx::PgPool;
use std::collections::HashMap;

use crate::api::dto::{SyncChanges, SyncPullResponse, SyncRequest, TableChanges};

/// App state shared across all handlers
#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub redis: RedisPool,
}

/// POST /api/sync
pub async fn sync_handler(
    State(state): State<AppState>,
    Json(payload): Json<SyncRequest>,
) -> impl IntoResponse {
    // ── PULL PHASE ────────────────────────────────────────────────────────────
    let last_pulled_at = payload.last_pulled_at.unwrap_or(0);
    let since = chrono::DateTime::from_timestamp_millis(last_pulled_at)
        .unwrap_or(chrono::DateTime::UNIX_EPOCH.into());

    let pull_result = pull_changes(&state, since).await;

    // ── PUSH PHASE ────────────────────────────────────────────────────────────
    if let Some(changes) = payload.changes {
        let lock_key = "lock:sync:push";
        let lock_result = acquire_redis_lock(&state.redis, lock_key, 10).await;

        match lock_result {
            Ok(_) => {
                if let Err(e) = push_changes(&state.db, changes.clone()).await {
                    release_redis_lock(&state.redis, lock_key).await;
                    return (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        Json(json!({ "error": format!("Push failed: {}", e) })),
                    ).into_response();
                }
                
                // Trigger budget regeneration if recurring rules were modified
                if let Some(rules_changes) = changes.tables.get("recurring_rules") {
                    if !rules_changes.created.is_empty() || !rules_changes.updated.is_empty() || !rules_changes.deleted.is_empty() {
                         // Extract a user_id to run generation for. In real app, from auth token.
                         // Here we assume first item has user_id
                         let user_id = rules_changes.created.first()
                             .or_else(|| rules_changes.updated.first())
                             .and_then(|v| parse_uuid(v, "user_id").into())
                             .unwrap_or_else(uuid::Uuid::nil);
                         
                         if !user_id.is_nil() {
                             // Spawn generation in background so sync returns immediately
                             let db_clone = state.db.clone();
                             let redis_clone = state.redis.clone();
                             tokio::spawn(async move {
                                 let _ = crate::core::budget::regenerate_budgets(&db_clone, &redis_clone, user_id).await;
                             });
                         }
                    }
                }
                
                release_redis_lock(&state.redis, lock_key).await;
            }
            Err(_) => {
                return (
                    StatusCode::CONFLICT,
                    Json(json!({ "error": "Sync already in progress. Retry shortly." })),
                ).into_response();
            }
        }
    }

    // ── RESPONSE ──────────────────────────────────────────────────────────────
    match pull_result {
        Ok(response) => (StatusCode::OK, Json(serde_json::to_value(response).unwrap())).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": format!("Pull failed: {}", e) })),
        ).into_response(),
    }
}

// ═════════════════════════════════════════════════════════════════════════════
// PULL
// ═════════════════════════════════════════════════════════════════════════════

async fn pull_changes(
    state: &AppState,
    since: chrono::DateTime<chrono::Utc>,
) -> Result<SyncPullResponse, sqlx::Error> {
    let db = &state.db;
    use sqlx::Row;
    let mut tables: HashMap<String, TableChanges> = HashMap::new();

    // ── salary_profiles ──────────────────────────────────────────────────────
    {
        let rows = sqlx::query(
            r#"SELECT id::text, user_id::text,
                      gross_pay::text, food_allowance::text,
                      labor_ins::text, health_ins::text, welfare::text, withholding_tax::text,
                      payday, components::text, last_generated_month,
                      extract(epoch from updated_at)::bigint * 1000 AS updated_at_ms,
                      deleted_at
               FROM salary_profiles WHERE updated_at > $1"#,
        )
        .bind(since)
        .fetch_all(db)
        .await?;

        let mut created = vec![];
        let mut updated = vec![];
        let mut deleted = vec![];

        for row in rows {
            let del: Option<chrono::DateTime<chrono::Utc>> = row.try_get("deleted_at").ok().flatten();
            if del.is_some() {
                if let Some(id) = row.try_get::<Option<String>, _>("id").ok().flatten() {
                    deleted.push(id);
                }
            } else {
                updated.push(json!({
                    "id":                   row.try_get::<Option<String>,_>("id").ok().flatten(),
                    "user_id":              row.try_get::<Option<String>,_>("user_id").ok().flatten(),
                    "gross_pay":            row.try_get::<Option<String>,_>("gross_pay").ok().flatten(),
                    "food_allowance":       row.try_get::<Option<String>,_>("food_allowance").ok().flatten(),
                    "labor_ins":            row.try_get::<Option<String>,_>("labor_ins").ok().flatten(),
                    "health_ins":           row.try_get::<Option<String>,_>("health_ins").ok().flatten(),
                    "welfare":              row.try_get::<Option<String>,_>("welfare").ok().flatten(),
                    "withholding_tax":      row.try_get::<Option<String>,_>("withholding_tax").ok().flatten(),
                    "payday":               row.try_get::<Option<i32>,_>("payday").ok().flatten(),
                    "components":           row.try_get::<Option<String>,_>("components").ok().flatten(),
                    "last_generated_month": row.try_get::<Option<String>,_>("last_generated_month").ok().flatten(),
                    "updated_at":           row.try_get::<Option<i64>,_>("updated_at_ms").ok().flatten(),
                }));
            }
        }
        tables.insert("salary_profiles".into(), TableChanges { created, updated, deleted });
    }

    // ── budget_groups ────────────────────────────────────────────────────────
    {
        let rows = sqlx::query(
            r#"SELECT id::text, user_id::text, name, color, sort_order,
                      extract(epoch from updated_at)::bigint * 1000 AS updated_at_ms,
                      deleted_at
               FROM budget_groups WHERE updated_at > $1"#,
        )
        .bind(since)
        .fetch_all(db)
        .await?;

        let mut created = vec![];
        let mut updated = vec![];
        let mut deleted = vec![];

        for row in rows {
            let del: Option<chrono::DateTime<chrono::Utc>> = row.try_get("deleted_at").ok().flatten();
            if del.is_some() {
                if let Some(id) = row.try_get::<Option<String>, _>("id").ok().flatten() {
                    deleted.push(id);
                }
            } else {
                updated.push(json!({
                    "id":         row.try_get::<Option<String>,_>("id").ok().flatten(),
                    "user_id":    row.try_get::<Option<String>,_>("user_id").ok().flatten(),
                    "name":       row.try_get::<Option<String>,_>("name").ok().flatten(),
                    "color":      row.try_get::<Option<String>,_>("color").ok().flatten(),
                    "sort_order": row.try_get::<Option<i32>,_>("sort_order").ok().flatten(),
                    "updated_at": row.try_get::<Option<i64>,_>("updated_at_ms").ok().flatten(),
                }));
            }
        }
        tables.insert("budget_groups".into(), TableChanges { created, updated, deleted });
    }

    // ── budget_entries ───────────────────────────────────────────────────────
    {
        let mut rows = sqlx::query(
            r#"SELECT id::text, user_id::text, month, category_id, amount::text, status,
                      group_id::text,
                      extract(epoch from updated_at)::bigint * 1000 AS updated_at_ms,
                      deleted_at
               FROM budget_entries WHERE updated_at > $1"#,
        )
        .bind(since)
        .fetch_all(db)
        .await?;

        let mut created = vec![];
        let mut updated = vec![];
        let mut deleted = vec![];
        
        // ── AUTO AMORTIZATION ──
        // Special case: If user is new (no budget entries), generate tax amortization.
        if rows.is_empty() && since.timestamp() == 0 {
             // In a real app, find user_id from token. Here we find the first user.
             if let Ok(user_id) = sqlx::query_scalar::<_, uuid::Uuid>("SELECT id FROM users LIMIT 1").fetch_one(db).await {
                 if let Ok(profile) = sqlx::query_as::<_, crate::core::models::SalaryProfile>("SELECT * FROM salary_profiles WHERE user_id = $1 LIMIT 1").bind(user_id).fetch_one(db).await {
                     let auto_entries = crate::core::budget::generate_tax_amortization(&profile, 2025);
                     for e in auto_entries {
                         let _ = sqlx::query("INSERT INTO budget_entries (id, user_id, month, category_id, amount, status, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING")
                             .bind(e.id).bind(e.user_id).bind(e.month).bind(e.category_id).bind(e.amount).bind(e.status).bind(e.updated_at)
                             .execute(db).await;
                     }
                     rows = sqlx::query(
                        r#"SELECT id::text, user_id::text, month, category_id, amount::text, status,
                                  group_id::text,
                                  extract(epoch from updated_at)::bigint * 1000 AS updated_at_ms,
                                  deleted_at
                           FROM budget_entries WHERE updated_at > $1"#
                    ).bind(since).fetch_all(db).await?;
                 }
             }
        }

        for row in rows {
            let del: Option<chrono::DateTime<chrono::Utc>> = row.try_get("deleted_at").ok().flatten();
            if del.is_some() {
                if let Some(id) = row.try_get::<Option<String>, _>("id").ok().flatten() {
                    deleted.push(id);
                }
            } else {
                updated.push(json!({
                    "id":          row.try_get::<Option<String>,_>("id").ok().flatten(),
                    "user_id":     row.try_get::<Option<String>,_>("user_id").ok().flatten(),
                    "month":       row.try_get::<Option<String>,_>("month").ok().flatten(),
                    "category_id": row.try_get::<Option<String>,_>("category_id").ok().flatten(),
                    "amount":      row.try_get::<Option<String>,_>("amount").ok().flatten(),
                    "status":      row.try_get::<Option<String>,_>("status").ok().flatten(),
                    "group_id":    row.try_get::<Option<String>,_>("group_id").ok().flatten(),
                    "updated_at":  row.try_get::<Option<i64>,_>("updated_at_ms").ok().flatten(),
                }));
            }
        }
        tables.insert("budget_entries".into(), TableChanges { created, updated, deleted });
    }

    // ── rsu_grants ───────────────────────────────────────────────────────────
    {
        let rows = sqlx::query(
            r#"SELECT id::text, user_id::text, ticker, total_units::text, vesting_schedule::text,
                      extract(epoch from updated_at)::bigint * 1000 AS updated_at_ms,
                      deleted_at
               FROM rsu_grants WHERE updated_at > $1"#,
        )
        .bind(since)
        .fetch_all(db)
        .await?;

        let mut created = vec![];
        let mut updated = vec![];
        let mut deleted = vec![];

        for row in rows {
            let del: Option<chrono::DateTime<chrono::Utc>> = row.try_get("deleted_at").ok().flatten();
            if del.is_some() {
                if let Some(id) = row.try_get::<Option<String>, _>("id").ok().flatten() {
                    deleted.push(id);
                }
            } else {
                updated.push(json!({
                    "id":               row.try_get::<Option<String>,_>("id").ok().flatten(),
                    "user_id":          row.try_get::<Option<String>,_>("user_id").ok().flatten(),
                    "ticker":           row.try_get::<Option<String>,_>("ticker").ok().flatten(),
                    "total_units":      row.try_get::<Option<String>,_>("total_units").ok().flatten(),
                    "vesting_schedule": row.try_get::<Option<String>,_>("vesting_schedule").ok().flatten(),
                    "updated_at":       row.try_get::<Option<i64>,_>("updated_at_ms").ok().flatten(),
                }));
            }
        }
        tables.insert("rsu_grants".into(), TableChanges { created, updated, deleted });
    }

    // ── rsu_vestings ─────────────────────────────────────────────────────────
    {
        let rows = sqlx::query(
            r#"SELECT id::text, grant_id::text, vest_date::text, units::text,
                      actual_price::text, actual_fx_rate::text, status,
                      extract(epoch from updated_at)::bigint * 1000 AS updated_at_ms,
                      deleted_at
               FROM rsu_vestings WHERE updated_at > $1"#,
        )
        .bind(since)
        .fetch_all(db)
        .await?;

        let mut created = vec![];
        let mut updated = vec![];
        let mut deleted = vec![];

        for row in rows {
            let del: Option<chrono::DateTime<chrono::Utc>> = row.try_get("deleted_at").ok().flatten();
            if del.is_some() {
                if let Some(id) = row.try_get::<Option<String>, _>("id").ok().flatten() {
                    deleted.push(id);
                }
            } else {
                updated.push(json!({
                    "id":             row.try_get::<Option<String>,_>("id").ok().flatten(),
                    "grant_id":       row.try_get::<Option<String>,_>("grant_id").ok().flatten(),
                    "vest_date":      row.try_get::<Option<String>,_>("vest_date").ok().flatten(),
                    "units":          row.try_get::<Option<String>,_>("units").ok().flatten(),
                    "actual_price":   row.try_get::<Option<String>,_>("actual_price").ok().flatten(),
                    "actual_fx_rate": row.try_get::<Option<String>,_>("actual_fx_rate").ok().flatten(),
                    "status":         row.try_get::<Option<String>,_>("status").ok().flatten(),
                    "updated_at":     row.try_get::<Option<i64>,_>("updated_at_ms").ok().flatten(),
                }));
            }
        }
        tables.insert("rsu_vestings".into(), TableChanges { created, updated, deleted });
    }

    // ── recurring_rules ──────────────────────────────────────────────────────
    {
        let rows = sqlx::query(
            r#"SELECT id::text, user_id::text, category_id, pattern, amount::text, duration_end_date::text,
                      extract(epoch from updated_at)::bigint * 1000 AS updated_at_ms,
                      deleted_at
               FROM recurring_rules WHERE updated_at > $1"#,
        )
        .bind(since)
        .fetch_all(db)
        .await?;

        let mut created = vec![];
        let mut updated = vec![];
        let mut deleted = vec![];

        for row in rows {
            let del: Option<chrono::DateTime<chrono::Utc>> = row.try_get("deleted_at").ok().flatten();
            if del.is_some() {
                if let Some(id) = row.try_get::<Option<String>, _>("id").ok().flatten() {
                    deleted.push(id);
                }
            } else {
                updated.push(json!({
                    "id":                row.try_get::<Option<String>,_>("id").ok().flatten(),
                    "user_id":           row.try_get::<Option<String>,_>("user_id").ok().flatten(),
                    "category_id":       row.try_get::<Option<String>,_>("category_id").ok().flatten(),
                    "pattern":           row.try_get::<Option<String>,_>("pattern").ok().flatten(),
                    "amount":            row.try_get::<Option<String>,_>("amount").ok().flatten(),
                    "duration_end_date": row.try_get::<Option<String>,_>("duration_end_date").ok().flatten(),
                    "updated_at":        row.try_get::<Option<i64>,_>("updated_at_ms").ok().flatten(),
                }));
            }
        }
        tables.insert("recurring_rules".into(), TableChanges { created, updated, deleted });
    }

    Ok(SyncPullResponse {
        changes: SyncChanges { tables },
        timestamp: chrono::Utc::now().timestamp_millis(),
        market_data: Some(crate::core::market::get_market_data(&state.redis).await),
    })
}

// ═════════════════════════════════════════════════════════════════════════════
// PUSH
// ═════════════════════════════════════════════════════════════════════════════

async fn push_changes(
    db: &PgPool,
    changes: SyncChanges,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let mut tx = db.begin().await?;

    // Dynamic auto-creation of mock users based on incoming sync data user IDs to satisfy foreign keys
    let mut user_ids = std::collections::HashSet::new();
    for (_table_name, table_changes) in &changes.tables {
        for record in table_changes.created.iter().chain(table_changes.updated.iter()) {
            if let Some(uid_str) = record["user_id"].as_str() {
                if let Ok(uid) = uid_str.parse::<uuid::Uuid>() {
                    user_ids.insert(uid);
                }
            }
        }
    }

    for uid in user_ids {
        let email = format!("user-{}@net232.app", uid);
        sqlx::query(
            "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING"
        )
        .bind(uid)
        .bind(email)
        .bind("nopassword")
        .execute(&mut *tx)
        .await?;
    }

    for (table_name, table_changes) in &changes.tables {
        // ── upserts (created + updated) ──────────────────────────────────────
        for record in table_changes.created.iter().chain(table_changes.updated.iter()) {
            match table_name.as_str() {
                "salary_profiles" => upsert_salary_profile(&mut tx, record).await?,
                "budget_entries"  => upsert_budget_entry(&mut tx, record).await?,
                "budget_groups"   => upsert_budget_group(&mut tx, record).await?,
                "rsu_grants"      => upsert_rsu_grant(&mut tx, record).await?,
                "rsu_vestings"    => upsert_rsu_vesting(&mut tx, record).await?,
                "recurring_rules" => upsert_recurring_rule(&mut tx, record).await?,
                _ => {}
            }
        }

        // ── soft deletes ─────────────────────────────────────────────────────
        for id in &table_changes.deleted {
            let sql = match table_name.as_str() {
                "salary_profiles" => "UPDATE salary_profiles SET deleted_at = NOW() WHERE id = $1::uuid",
                "budget_entries"  => "UPDATE budget_entries  SET deleted_at = NOW() WHERE id = $1::uuid",
                "budget_groups"   => "UPDATE budget_groups   SET deleted_at = NOW() WHERE id = $1::uuid",
                "rsu_grants"      => "UPDATE rsu_grants      SET deleted_at = NOW() WHERE id = $1::uuid",
                "rsu_vestings"    => "UPDATE rsu_vestings    SET deleted_at = NOW() WHERE id = $1::uuid",
                "recurring_rules" => "UPDATE recurring_rules SET deleted_at = NOW() WHERE id = $1::uuid",
                _ => continue,
            };
            sqlx::query(sql)
                .bind(id.parse::<uuid::Uuid>().unwrap_or_default())
                .execute(&mut *tx)
                .await?;
        }
    }

    tx.commit().await?;
    Ok(())
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn parse_uuid(v: &Value, key: &str) -> uuid::Uuid {
    v[key].as_str().and_then(|s| s.parse().ok()).unwrap_or_default()
}

fn parse_bd(v: &Value, key: &str, default: &str) -> bigdecimal::BigDecimal {
    v[key].as_str().unwrap_or(default).parse()
        .unwrap_or_else(|_| bigdecimal::BigDecimal::from(0))
}

fn parse_ts(v: &Value, key: &str) -> chrono::DateTime<chrono::Utc> {
    let ms = v[key].as_i64().unwrap_or(0);
    chrono::DateTime::from_timestamp_millis(ms)
        .unwrap_or(chrono::DateTime::UNIX_EPOCH.into())
}

async fn upsert_salary_profile(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    r: &Value,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"INSERT INTO salary_profiles
               (id, user_id, gross_pay, food_allowance, labor_ins, health_ins, welfare, withholding_tax, payday, components, last_generated_month, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12)
           ON CONFLICT (id) DO UPDATE
             SET gross_pay=EXCLUDED.gross_pay, food_allowance=EXCLUDED.food_allowance,
                 labor_ins=EXCLUDED.labor_ins, health_ins=EXCLUDED.health_ins,
                 welfare=EXCLUDED.welfare, withholding_tax=EXCLUDED.withholding_tax,
                 payday=EXCLUDED.payday, components=EXCLUDED.components,
                 last_generated_month=EXCLUDED.last_generated_month,
                 updated_at=EXCLUDED.updated_at
             WHERE salary_profiles.updated_at < EXCLUDED.updated_at"#,
    )
    .bind(parse_uuid(r, "id"))
    .bind(parse_uuid(r, "user_id"))
    .bind(parse_bd(r, "gross_pay", "0"))
    .bind(parse_bd(r, "food_allowance", "3000"))
    .bind(parse_bd(r, "labor_ins", "0"))
    .bind(parse_bd(r, "health_ins", "0"))
    .bind(parse_bd(r, "welfare", "0"))
    .bind(parse_bd(r, "withholding_tax", "0"))
    .bind(r["payday"].as_i64().map(|v| v as i32))
    .bind(r["components"].as_str().unwrap_or("[]"))
    .bind(r["last_generated_month"].as_str())
    .bind(parse_ts(r, "updated_at"))
    .execute(&mut **tx)
    .await?;
    Ok(())
}

async fn upsert_budget_entry(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    r: &Value,
) -> Result<(), sqlx::Error> {
    let group_id: Option<uuid::Uuid> = r["group_id"].as_str()
        .and_then(|s| s.parse().ok());

    sqlx::query(
        r#"INSERT INTO budget_entries (id, user_id, month, category_id, amount, status, group_id, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (id) DO UPDATE
             SET amount=EXCLUDED.amount, status=EXCLUDED.status,
                 group_id=EXCLUDED.group_id,
                 updated_at=EXCLUDED.updated_at
             WHERE budget_entries.updated_at < EXCLUDED.updated_at"#,
    )
    .bind(parse_uuid(r, "id"))
    .bind(parse_uuid(r, "user_id"))
    .bind(r["month"].as_str().unwrap_or(""))
    .bind(r["category_id"].as_str().unwrap_or(""))
    .bind(parse_bd(r, "amount", "0"))
    .bind(r["status"].as_str().unwrap_or("MANUAL"))
    .bind(group_id)
    .bind(parse_ts(r, "updated_at"))
    .execute(&mut **tx)
    .await?;
    Ok(())
}

async fn upsert_budget_group(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    r: &Value,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"INSERT INTO budget_groups (id, user_id, name, color, sort_order, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (id) DO UPDATE
             SET name=EXCLUDED.name, color=EXCLUDED.color,
                 sort_order=EXCLUDED.sort_order,
                 updated_at=EXCLUDED.updated_at
             WHERE budget_groups.updated_at < EXCLUDED.updated_at"#,
    )
    .bind(parse_uuid(r, "id"))
    .bind(parse_uuid(r, "user_id"))
    .bind(r["name"].as_str().unwrap_or(""))
    .bind(r["color"].as_str())
    .bind(r["sort_order"].as_i64().unwrap_or(0) as i32)
    .bind(parse_ts(r, "updated_at"))
    .execute(&mut **tx)
    .await?;
    Ok(())
}

async fn upsert_rsu_grant(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    r: &Value,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"INSERT INTO rsu_grants (id, user_id, ticker, total_units, vesting_schedule, updated_at)
           VALUES ($1,$2,$3,$4,$5::jsonb,$6)
           ON CONFLICT (id) DO UPDATE
             SET total_units=EXCLUDED.total_units,
                 vesting_schedule=EXCLUDED.vesting_schedule,
                 updated_at=EXCLUDED.updated_at
             WHERE rsu_grants.updated_at < EXCLUDED.updated_at"#,
    )
    .bind(parse_uuid(r, "id"))
    .bind(parse_uuid(r, "user_id"))
    .bind(r["ticker"].as_str().unwrap_or(""))
    .bind(parse_bd(r, "total_units", "0"))
    .bind(r["vesting_schedule"].as_str().unwrap_or("[]"))
    .bind(parse_ts(r, "updated_at"))
    .execute(&mut **tx)
    .await?;
    Ok(())
}

async fn upsert_rsu_vesting(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    r: &Value,
) -> Result<(), sqlx::Error> {
    let vest_date: chrono::NaiveDate = r["vest_date"].as_str()
        .and_then(|s| s.parse().ok())
        .unwrap_or_else(|| chrono::NaiveDate::from_ymd_opt(2000, 1, 1).unwrap());

    let actual_price: Option<bigdecimal::BigDecimal> = r["actual_price"].as_str()
        .and_then(|s| s.parse().ok());
    let actual_fx_rate: Option<bigdecimal::BigDecimal> = r["actual_fx_rate"].as_str()
        .and_then(|s| s.parse().ok());

    sqlx::query(
        r#"INSERT INTO rsu_vestings (id, grant_id, vest_date, units, actual_price, actual_fx_rate, status, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (id) DO UPDATE
             SET actual_price=EXCLUDED.actual_price,
                 actual_fx_rate=EXCLUDED.actual_fx_rate,
                 status=EXCLUDED.status,
                 updated_at=EXCLUDED.updated_at
             WHERE rsu_vestings.updated_at < EXCLUDED.updated_at"#,
    )
    .bind(parse_uuid(r, "id"))
    .bind(parse_uuid(r, "grant_id"))
    .bind(vest_date)
    .bind(parse_bd(r, "units", "0"))
    .bind(actual_price)
    .bind(actual_fx_rate)
    .bind(r["status"].as_str().unwrap_or("PENDING"))
    .bind(parse_ts(r, "updated_at"))
    .execute(&mut **tx)
    .await?;
    Ok(())
}

async fn upsert_recurring_rule(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    r: &Value,
) -> Result<(), sqlx::Error> {
    let duration_end_date: chrono::NaiveDate = r["duration_end_date"].as_str()
        .and_then(|s| s.parse().ok())
        .unwrap_or_else(|| chrono::NaiveDate::from_ymd_opt(2099, 12, 31).unwrap());

    sqlx::query(
        r#"INSERT INTO recurring_rules (id, user_id, category_id, pattern, amount, duration_end_date, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (id) DO UPDATE
             SET category_id=EXCLUDED.category_id,
                 pattern=EXCLUDED.pattern,
                 amount=EXCLUDED.amount,
                 duration_end_date=EXCLUDED.duration_end_date,
                 updated_at=EXCLUDED.updated_at
             WHERE recurring_rules.updated_at < EXCLUDED.updated_at"#,
    )
    .bind(parse_uuid(r, "id"))
    .bind(parse_uuid(r, "user_id"))
    .bind(r["category_id"].as_str().unwrap_or(""))
    .bind(r["pattern"].as_str().unwrap_or(""))
    .bind(parse_bd(r, "amount", "0"))
    .bind(duration_end_date)
    .bind(parse_ts(r, "updated_at"))
    .execute(&mut **tx)
    .await?;
    Ok(())
}

// ── Redis lock ────────────────────────────────────────────────────────────────
async fn acquire_redis_lock(redis: &RedisPool, key: &str, ttl_secs: usize) -> Result<(), ()> {
    let mut conn = redis.get().await.map_err(|_| ())?;
    let result: Option<String> = deadpool_redis::redis::cmd("SET")
        .arg(key).arg("1").arg("NX").arg("EX").arg(ttl_secs)
        .query_async(&mut conn).await.map_err(|_| ())?;
    if result.is_some() { Ok(()) } else { Err(()) }
}

async fn release_redis_lock(redis: &RedisPool, key: &str) {
    if let Ok(mut conn) = redis.get().await {
        let _: Result<(), _> = deadpool_redis::redis::cmd("DEL")
            .arg(key).query_async(&mut conn).await;
    }
}
