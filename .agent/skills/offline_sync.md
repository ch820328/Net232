---
name: Offline-First Sync
description: 處理 React Native 本地資料庫與 Rust 後端的雙向同步
---

# Skill: Offline-First Sync

## 架構設計
* **本地端資料庫**: 使用 WatermelonDB 負責前端資料儲存，其 `sync()` 機制與我們的後端 API 對接。
* **資料表必備欄位**: 所有有同步需求的資料表 (如 `BudgetEntries`) 必須具備 `updated_at` 與 `last_synced_at` 的毫秒級時間戳。不使用硬性刪除，而是加上 `deleted_at` 欄位以標記軟刪除。

## 衝突解決 (Conflict Resolution)
1. 採用 LWW (Last Write Wins)。
2. 後端在接收 PushtheSyncRequest 時：
   * 比對傳入資料的 `updated_at` 與資料庫現有紀錄的 `updated_at`。
   * 若傳入的 `updated_at` 更新，則覆寫並更新 `last_synced_at`。
   * 若伺服器版本的 `updated_at` 較新，則忽略該筆 Push，等待後續 Pull 回傳給前端覆蓋。
