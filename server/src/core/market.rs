use bigdecimal::BigDecimal;
use serde::{Deserialize, Serialize};
use std::str::FromStr;
use deadpool_redis::redis::cmd;
use deadpool_redis::Pool as RedisPool;
use bigdecimal::FromPrimitive;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HistoryPoint {
    pub date:  String, // YYYY-MM-DD
    pub value: BigDecimal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MarketData {
    pub smci_price_usd: BigDecimal,
    pub usd_twd_rate:   BigDecimal,
    pub smci_history:   Vec<HistoryPoint>,
    pub usd_twd_history: Vec<HistoryPoint>,
    pub last_updated:   chrono::DateTime<chrono::Utc>,
}

/// Fetches market data using Redis as a cache (1-hour TTL)
pub async fn get_market_data(redis: &RedisPool) -> MarketData {
    let cache_key = "cache:market_data";
    
    // 1. Try Cache
    if let Ok(mut conn) = redis.get().await {
        let cached: Option<String> = cmd("GET").arg(cache_key).query_async(&mut conn).await.unwrap_or(None);
        if let Some(data_str) = cached {
            if let Ok(data) = serde_json::from_str::<MarketData>(&data_str) {
                // If data is less than 1 hour old, return it
                if (chrono::Utc::now() - data.last_updated).num_hours() < 1 {
                    return data;
                }
            }
        }
    }

    // 2. Fetch Live from Yahoo Finance
    let smci_price = fetch_yahoo_finance_price("SMCI").await.unwrap_or_else(|| BigDecimal::from_str("36.55").unwrap());
    let fx_rate = fetch_yahoo_finance_price("USDTWD=X").await.unwrap_or_else(|| BigDecimal::from_str("31.82").unwrap());
    
    let smci_history = fetch_yahoo_finance_history("SMCI").await.unwrap_or_default();
    let fx_history = fetch_yahoo_finance_history("USDTWD=X").await.unwrap_or_default();

    let data = MarketData {
        smci_price_usd: smci_price,
        usd_twd_rate:   fx_rate,
        smci_history,
        usd_twd_history: fx_history,
        last_updated:   chrono::Utc::now(),
    };

    // 3. Save to Cache
    if let Ok(mut conn) = redis.get().await {
        let _ : Result<(), _> = cmd("SET")
            .arg(cache_key)
            .arg(serde_json::to_string(&data).unwrap())
            .arg("EX")
            .arg(3600) // 1 hour
            .query_async(&mut conn).await;
    }

    data
}

async fn fetch_yahoo_finance_price(symbol: &str) -> Option<BigDecimal> {
    let url = format!("https://query1.finance.yahoo.com/v8/finance/chart/{}", symbol);
    let client = reqwest::Client::new();
    let resp = client.get(&url).send().await.ok()?;
    let json: serde_json::Value = resp.json().await.ok()?;
    let price_f64 = json["chart"]["result"][0]["meta"]["regularMarketPrice"].as_f64()?;
    BigDecimal::from_f64(price_f64)
}

async fn fetch_yahoo_finance_history(symbol: &str) -> Option<Vec<HistoryPoint>> {
    // Fetch last 30 days
    let url = format!("https://query1.finance.yahoo.com/v8/finance/chart/{}?range=30d&interval=1d", symbol);
    let client = reqwest::Client::new();
    let resp = client.get(&url).send().await.ok()?;
    let json: serde_json::Value = resp.json().await.ok()?;
    
    let timestamps = json["chart"]["result"][0]["timestamp"].as_array()?;
    let prices = json["chart"]["result"][0]["indicators"]["quote"][0]["close"].as_array()?;
    
    let mut history = Vec::new();
    for (ts, price) in timestamps.iter().zip(prices.iter()) {
        if let (Some(t), Some(p)) = (ts.as_i64(), price.as_f64()) {
            let date = chrono::DateTime::from_timestamp(t, 0)
                .map(|dt| dt.format("%Y-%m-%d").to_string())
                .unwrap_or_default();
            if let Some(val) = BigDecimal::from_f64(p) {
                history.push(HistoryPoint { date, value: val });
            }
        }
    }
    Some(history)
}
