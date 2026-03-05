use sqlx::PgPool;
use uuid::Uuid;
use bigdecimal::BigDecimal;
use std::str::FromStr;
use dotenvy::dotenv;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenv().ok();
    let database_url = std::env::var("DATABASE_URL")
        .expect("DATABASE_URL must be set in .env");
    
    let pool = PgPool::connect(&database_url).await?;
    let user_id = Uuid::new_v4();

    println!("🌱 Seeding database for user: {}", user_id);

    // 0. User
    sqlx::query("INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)")
        .bind(user_id)
        .bind("demo@example.com")
        .bind("hashed_pass")
        .execute(&pool).await?;

    // 1. Salary Profile
    sqlx::query(
        r#"INSERT INTO salary_profiles 
           (id, user_id, gross_pay, food_allowance, labor_ins, health_ins, welfare, withholding_tax, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())"#
    )
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(BigDecimal::from_str("93857").unwrap())
    .bind(BigDecimal::from_str("3000").unwrap())
    .bind(BigDecimal::from_str("1145").unwrap())
    .bind(BigDecimal::from_str("3136").unwrap())
    .bind(BigDecimal::from_str("484").unwrap())
    .bind(BigDecimal::from_str("3250").unwrap())
    .execute(&pool).await?;

    // 2. RSU Grant
    let grant_id = Uuid::new_v4();
    sqlx::query(
        r#"INSERT INTO rsu_grants (id, user_id, ticker, total_units, vesting_schedule, updated_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, NOW())"#
    )
    .bind(grant_id)
    .bind(user_id)
    .bind("SMCI")
    .bind(BigDecimal::from_str("100").unwrap())
    .bind(r#"[{"month": 2, "units": 25}, {"month": 5, "units": 25}, {"month": 8, "units": 25}, {"month": 11, "units": 25}]"#)
    .execute(&pool).await?;

    // 3. RSU Vestings
    let vestings = vec![
        ("2025-02-15", 25, "VESTED", Some("34.2"), Some("31.5")),
        ("2025-05-15", 25, "PENDING", None, None),
        ("2025-08-15", 25, "PENDING", None, None),
        ("2025-11-15", 25, "PENDING", None, None),
    ];

    for (date, units, status, price, fx) in vestings {
        sqlx::query(
            r#"INSERT INTO rsu_vestings (id, grant_id, vest_date, units, actual_price, actual_fx_rate, status, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())"#
        )
        .bind(Uuid::new_v4())
        .bind(grant_id)
        .bind(chrono::NaiveDate::parse_from_str(date, "%Y-%m-%d")?)
        .bind(BigDecimal::from(units))
        .bind(price.map(|p| BigDecimal::from_str(p).unwrap()))
        .bind(fx.map(|f| BigDecimal::from_str(f).unwrap()))
        .bind(status)
        .execute(&pool).await?;
    }

    // 4. Budget Entries
    let categories = vec!["房屋管理費", "餐飲生活費", "保險費"];
    for (i, cat) in categories.iter().enumerate() {
        sqlx::query(
            r#"INSERT INTO budget_entries (id, user_id, month, category_id, amount, status, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, NOW())"#
        )
        .bind(Uuid::new_v4())
        .bind(user_id)
        .bind("2025-05")
        .bind(cat.to_string())
        .bind(BigDecimal::from(-3000 * (i as i64 + 1)))
        .bind("MANUAL")
        .execute(&pool).await?;
    }

    println!("✅ Seeding complete!");
    Ok(())
}
