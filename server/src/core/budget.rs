use bigdecimal::{BigDecimal, FromPrimitive};
use crate::core::models::{SalaryProfile, BudgetEntry, RecurringRule};
use uuid::Uuid;
use chrono::Datelike;
use deadpool_redis::Pool as RedisPool;
use sqlx::PgPool;/// 預算攤提邏輯：
/// 根據薪資配置中的預估稅額，自動產生 12 個月的「預算項目」
/// 
/// 目的：讓使用者每個月看到「分攤後」的真實結餘，而非五月才一次大出血
pub fn generate_tax_amortization(
    profile: &SalaryProfile,
    year: i32,
) -> Vec<BudgetEntry> {
    let mut entries = Vec::new();
    
    // 1. 預扣所得稅攤提 (假設我們想要追蹤預估的補稅金額)
    // 這裡我們先簡單模擬：將一個固定的年度預算分攤
    let annual_tax_buffer = BigDecimal::from_i64(4200 * 12).unwrap(); // 假設一年要存 5 萬稅金
    let monthly_amount = annual_tax_buffer / BigDecimal::from_i64(12).unwrap();

    for month_idx in 1..=12 {
        let month_str = format!("{}-{:02}", year, month_idx);
        entries.push(BudgetEntry {
            id: Uuid::new_v4(),
            user_id: profile.user_id,
            month: month_str,
            category_id: "所得稅分攤".to_string(),
            amount: -monthly_amount.clone(),
            status: "AUTO".to_string(),
            created_at: chrono::Utc::now(),
            updated_at: chrono::Utc::now(),
            last_synced_at: None,
            deleted_at: None,
        });
    }

    entries
}

pub async fn regenerate_budgets(
    db: &PgPool,
    redis: &RedisPool,
    user_id: Uuid,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let lock_key = format!("lock:budget_gen:{}", user_id);
    
    // 1. Acquire Redis Lock (TTL 60 secs)
    let mut conn = redis.get().await?;
    let lock_acquired: Option<String> = deadpool_redis::redis::cmd("SET")
        .arg(&lock_key)
        .arg("1")
        .arg("NX")
        .arg("EX")
        .arg(60)
        .query_async(&mut conn)
        .await?;
        
    if lock_acquired.is_none() {
        // Lock not acquired, generation already in progress for this user
        return Ok(());
    }

    // 2. Fetch recurring rules
    let rules: Vec<RecurringRule> = sqlx::query_as(
        "SELECT * FROM recurring_rules WHERE user_id = $1 AND deleted_at IS NULL"
    )
    .bind(user_id)
    .fetch_all(db)
    .await?;

    // 3. Determine 60-month window
    let now = chrono::Utc::now().naive_utc().date();
    let current_year = now.year();
    let current_month = now.month();
    
    let mut target_months = Vec::new(); // "YYYY-MM"
    for i in 0..60 {
        let y = current_year + ((current_month as i32 - 1 + i) / 12);
        let m = (current_month as i32 - 1 + i) % 12 + 1;
        target_months.push(format!("{:04}-{:02}", y, m));
    }

    let mut generated_entries: Vec<BudgetEntry> = Vec::new();
    let current_month_str = format!("{:04}-{:02}", current_year, current_month);
    
    // 4. Calculate entries per rule
    for rule in rules {
        for month_str in &target_months {
            let parts: Vec<&str> = month_str.split('-').collect();
            let y: i32 = parts[0].parse().unwrap();
            let m: u32 = parts[1].parse().unwrap();
            
            let month_start = chrono::NaiveDate::from_ymd_opt(y, m, 1).unwrap();
            if month_start > rule.duration_end_date {
                continue;
            }
            
            // "cron-like" parsing
            // "monthly" -> every month
            // "yearly:05" -> May every year
            // "bi-monthly:odd" -> Jan, Mar, May...
            // "bi-monthly:even" -> Feb, Apr, Jun...
            let mut should_generate = false;
            let pattern_parts: Vec<&str> = rule.pattern.split(':').collect();
            let base_pattern = pattern_parts[0];
            
            match base_pattern {
                "yearly" => {
                    let target_m: u32 = pattern_parts.get(1).unwrap_or(&"1").parse().unwrap_or(1);
                    if m == target_m { should_generate = true; }
                },
                "bi-monthly" => {
                    let target = *pattern_parts.get(1).unwrap_or(&"odd");
                    if target == "even" && m % 2 == 0 { should_generate = true; }
                    else if target == "odd" && m % 2 == 1 { should_generate = true; }
                },
                "monthly" | _ => {
                    should_generate = true;
                }
            }

            if should_generate {
                generated_entries.push(BudgetEntry {
                    id: Uuid::new_v4(),
                    user_id,
                    month: month_str.clone(),
                    category_id: rule.category_id.clone(),
                    amount: rule.amount.clone(),
                    status: "AUTO".to_string(),
                    created_at: chrono::Utc::now(),
                    updated_at: chrono::Utc::now(),
                    last_synced_at: None,
                    deleted_at: None,
                });
            }
        }
    }

    // 5. Transaction for Pruning and Writing Overrides
    let mut tx = db.begin().await?;

    // Prune old AUTO entries for the user from current month onwards
    sqlx::query(
        "DELETE FROM budget_entries WHERE user_id = $1 AND status = 'AUTO' AND month >= $2"
    )
    .bind(user_id)
    .bind(&current_month_str)
    .execute(&mut *tx)
    .await?;

    // Write new AUTO entries, skipping if a MANUAL entry exists for same category & month
    for entry in generated_entries {
        let exists: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM budget_entries WHERE user_id = $1 AND month = $2 AND category_id = $3 AND status = 'MANUAL' AND deleted_at IS NULL"
        )
        .bind(entry.user_id)
        .bind(&entry.month)
        .bind(&entry.category_id)
        .fetch_one(&mut *tx)
        .await?;

        if exists == 0 {
            sqlx::query(
                r#"INSERT INTO budget_entries (id, user_id, month, category_id, amount, status, updated_at, created_at)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8)"#
            )
            .bind(entry.id)
            .bind(entry.user_id)
            .bind(&entry.month)
            .bind(&entry.category_id)
            .bind(&entry.amount)
            .bind(&entry.status)
            .bind(entry.updated_at)
            .bind(entry.created_at)
            .execute(&mut *tx)
            .await?;
        }
    }

    tx.commit().await?;

    // 6. Release Lock
    let _: Result<(), _> = deadpool_redis::redis::cmd("DEL")
        .arg(&lock_key)
        .query_async(&mut conn)
        .await;

    Ok(())
}
