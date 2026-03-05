---
name: PostgreSQL Database Design
description: 負責 Net232 的關聯式資料庫正規化設計、效能調校與安全權限控管
---

# Skill: PostgreSQL Database Design

## 核心設計原則
1. **Schema 遷移 (Migrations)**: 
   * 嚴格禁止手動修改線上 Schema。所有 DDL (Data Definition Language) 變更必須寫成 `.sql` 腳本，透過 `sqlx migrate add` 管理版本，確保開發、測試、生產環境的結構一致。
2. **Offline-First 本地同步支援**:
   * 每張支援 Offline Sync 的 Table 皆須包含 `created_at`（預設為 `now()`，Immutable）、`updated_at`（每次變更時自動更新，Mutable）與 `last_synced_at` (追蹤與客戶端的同步水位)。
   * 若業務邏輯需要，使用 `deleted_at` 實作 Soft Delete 功能。
3. **Rust `sqlx` 互動規範**:
   * 絕不使用字串拼接組成動態 Query，全面採用 `sqlx::query!` 或參數化綁定，徹底防範 SQL Injection。
   * **複雜邏輯處理**: 首選在 Rust 應用程式 (API 層) 內撰寫商業邏輯，不依賴 PostgreSQL Stored Procedures 或 Triggers，確保邏輯容易被除錯與 Unit Test 涵蓋。
4. **交易 (Transactions)**:
   * 涉及跨 Table 或多筆 Row 同步更新時 (例如：批次插入未來 5 年 Budgets)，強制使用 Transaction 保證資料異動的原子性 (Atomicity)。
5. **資料庫層級 API 工具 (如 PostgREST / Supabase)**:
   * **決議:** Net232 專案 **不使用** 直接將 Database 曝露為 API 的工具 (如 PostgREST)。
   * **原因:** 包含 RSU 外部 API 抓取、稅務公式試算、Conflict Resolution (LWW) 等深度商業邏輯，交由 Rust 後端處理具備更大的擴充性與可維護性。因此，將一律透過 Rust (Axum + sqlx) 來當作與資料庫的中介層。
