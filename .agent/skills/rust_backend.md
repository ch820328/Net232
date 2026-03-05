---
name: Backend Architecture (Rust)
description: 定義 Rust API 開發規範與結構
---

# Skill: Backend Architecture (Rust)

## 技術堆疊
* Web Framework: `axum`
* Async Runtime: `tokio`
* ORM: `sqlx` (PostgreSQL)
* Cache/Lock: `deadpool-redis`

## 開發準則
1. **目錄結構**:
    * `server/src/api`: 存放 HTTP Routers 與 Handlers (例如: `handlers/salary.rs`)。
    * `server/src/core`: 存放不依賴 HTTP 的核心商業邏輯 (例如: 稅務計算器 `salary.rs` 與其測項 `salary_tests.rs`)。
    * `server/src/db`: 負責資料庫連線池與 migrations (`migrations/`)。
2. **錯誤處理**: 必須實作自訂的 `AppError` enum 並依賴 `axum::response::IntoResponse` 統一轉換成標準 JSON 錯誤回傳。
3. **安全與效能**:
    * 對外部 API 請求使用非同步 reqwest，並實作超時與重試。
    * 寫入 DB 時務必使用 Transaction (`sqlx::Transaction`) 確保原子性。
