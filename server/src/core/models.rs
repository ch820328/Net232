use bigdecimal::BigDecimal;
use chrono::{NaiveDate, DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub password_hash: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct SalaryProfile {
    pub id: Uuid,
    pub user_id: Uuid,
    pub gross_pay: BigDecimal,
    pub food_allowance: BigDecimal,
    pub labor_ins: BigDecimal,
    pub health_ins: BigDecimal,
    pub welfare: BigDecimal,
    pub withholding_tax: BigDecimal,
    pub payday: Option<i32>,
    pub components: Option<serde_json::Value>,
    pub last_generated_month: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_synced_at: Option<DateTime<Utc>>,
    pub deleted_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct RsuGrant {
    pub id: Uuid,
    pub user_id: Uuid,
    pub ticker: String,
    pub total_units: BigDecimal,
    pub vesting_schedule: serde_json::Value,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_synced_at: Option<DateTime<Utc>>,
    pub deleted_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct RsuVesting {
    pub id: Uuid,
    pub grant_id: Uuid,
    pub vest_date: NaiveDate,
    pub units: BigDecimal,
    pub actual_price: Option<BigDecimal>,
    pub actual_fx_rate: Option<BigDecimal>,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_synced_at: Option<DateTime<Utc>>,
    pub deleted_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct BudgetEntry {
    pub id: Uuid,
    pub user_id: Uuid,
    pub month: String,
    pub category_id: String,
    pub amount: BigDecimal,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_synced_at: Option<DateTime<Utc>>,
    pub deleted_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct RecurringRule {
    pub id: Uuid,
    pub user_id: Uuid,
    pub category_id: String,
    pub pattern: String,
    pub amount: BigDecimal,
    pub duration_end_date: NaiveDate,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_synced_at: Option<DateTime<Utc>>,
    pub deleted_at: Option<DateTime<Utc>>,
}
