# Net232 Technical Specification (Tech Spec) v1.1

## 一、 系統架構 (System Architecture)
採用 **Offline-First** 架構，確保隨時記帳的流暢度。
* **前端 (Client)**: **React Native** (支援 iOS/Android 雙平台)。
    * 本地端資料庫：WatermelonDB / Async Storage / SQLite (待選定，需支援 Observable 與 Sync)。
    * 後端 (Server)**:
    * 語言框架：**Rust (Axum)**。
    * 資料庫 (DB)：**PostgreSQL**。**（透過 Rust (sqlx) 作為中介層，處理複雜的稅務公式與 Offline Sync LWW 邏輯）**
    * 快取與鎖 (Cache & Lock)：**Redis** (用於分散式鎖與 API Rate Limiting)。

### 資料夾結構定義
* `android`: 安卓原生環境碼 (React Native 輸出)。
* `client`: 前端 Web/App 共通 Codebase (React Native)。
* `server`: 後端服務 (Rust)。
* `docker`: 部署用 Dockerfile 與 docker-compose.yml。Database volume 需掛載至專案目錄外。
* `scripts`: 維運與啟動腳本 (如 `run.sh`, `test.sh`)。
* `log`: 專案執行期間的日誌。
* `test`: 跨服務的整合或 E2E 測試。
* `.agent`: 定義 Agent 的 Skill 與 Roles 供開發階段使用。

## 二、 前後端同步機制 (Sync Mechanism)
* **API 架構**: 全系統僅存在一個主要的資料通訊端點：`/api/sync`。
    * 嚴格禁止實作 `GET /api/salary` 或 `POST /api/budget` 等 CRUD 端點。前端的操作全部寫入本地的 WatermelonDB 後，再批次透過 Sync 機制更新。
* **WatermelonDB Sync 協定**:
    * **Pull**: 透過 `last_pulled_at` 取得伺服器上自上次同步以來的最新變更 (`created`, `updated`, `deleted`) 並套用至本地。
    * **Push**: 將本地端的 `changes` 批次發送至後端進行合併。
* **衝突解決 (Conflict Resolution)**: 
    * 採用 **LWW (Last Write Wins)** 原則，以資料列 `updated_at` 時間戳記為準。對於 Push request 傳入的變更，若後端版本較新則加以忽略。
* **交易安全 (Transaction Safety)**: 
    * 寫入時使用 DB Transaction 保證原子性。
    * 針對特定資源（如：同時間修改同一筆預算），使用 **Redis Distributed Lock** 避免 Race Condition。

## 三、 後端技術選型評估: Rust vs Node.js

針對 Net232 這類重視資料一致性、背景排程（5年預算批次寫入）與外部 API 整合的財務系統，以下是效能與資源消耗的評估：

| 指標 | Rust (Actix-Web / Axum) | Node.js (Express / Fastify) | 評估結論 |
|---|---|---|---|
| **執行效能 (Performance)** | **極高**。編譯語言，無 GC 暫停，CPU 密集型運算（如大量預算生成）速度極快。 | **中高**。V8 引擎 JIT 執行，對 I/O 密集型任務表現優異，但 CPU 密集運算較弱。 | Rust 勝出。 |
| **記憶體消耗 (Memory)** | **極低**。通常只需幾十 MB 即可運行，適合資源受限的伺服器 (如 VPS)。 | **較高**。通常啟動即需 100MB+，且可能隨壓力增加。 | Rust 勝出。 |
| **型別安全 (Type Safety)** | **極高**。編譯期捕捉大量錯誤，嚴格的 Ownership 模型避免 Memory Leak。 | **中** (若用 TypeScript)。執行期仍為 JS，需依賴 Zod 等執行期檢查。 | Rust 勝出。 |
| **開發速度 (Dev Speed)** | **較慢**。學習曲線陡峭，Borrow Checker 容易卡關。生態系（ORM等）相對較新。 | **極快**。JS/TS 生態系龐大成熟（Prisma, TypeORM），開發迭代迅速。 | Node.js 勝出。 |
| **與前端一致性** | **無**。前後端上下文切換成本高。 | **極高**。前後端皆可使用 TypeScript，可共用型別 (Types/Interfaces)。 | Node.js 勝出。 |

**💡 決策結論：**
* 為了追求系統的效能與穩健度，已選定 **Rust (Axum)** 作為後端核心框架。

## 四、 資料庫模型 (Database Schema - PostgreSQL)

| Table | Key Fields | Constraints / Notes |
|---|---|---|
| `SalaryProfile` | `id`, `user_id`, `gross_pay`, `labor_ins`, `health_ins`, `withholding` | 儲存基本薪資與法定扣繳參數。 |
| `RSU_Grant` | `id`, `user_id`, `ticker`, `total_units`, `vesting_schedule` (JSON/Array) | 管理整包 RSU 狀態。 |
| `RSU_Vesting` | `id`, `grant_id`, `vest_date`, `units`, `actual_price`, `actual_fx_rate`, `status` (PENDING/VESTED) | 記錄單次歸屬的預估/實際數值。 |
| `BudgetEntries` | `id`, `user_id`, `month` (YYYY-MM), `category_id`, `amount`, `status` (AUTO/MANUAL) | 支援 5 年期預算寫入。 |
| `RecurringRules` | `id`, `user_id`, `category_id`, `pattern` (cron-like), `duration_end_date` | 管理雙月/年繳週期邏輯。 |

## 五、 關鍵演算法與整合 (Core Logic)

### A. RSU 即時估值與實領修正邏輯
* **預估模式 (Pending)**: 系統排程 (Cronjob/Redis) 背景抓取今日 SMCI 股價與 USD/TWD 匯率。計算公式：`(units * today_price * today_fx_rate) * 0.8`。
* **實領模式 (Vested)**: 使用者手動更新 `actual_price` 與 `actual_fx_rate`，這將覆蓋 API 抓取的預估值，成為該筆歸屬的確定價值。

### B. 長期預算生成與 Conflict Resolution (Redis Lock)
後端接收到建立 `RecurringRule` 的請求時：
1. **Acquire Lock**: 透過 Redis 鎖定該使用者的預算生成流程 (`lock:budget_gen:{user_id}`)。
2. **Calculate**: 計算未來 60 個月的日期與預算金額。
3. **Transaction**: 使用 PostgreSQL Transaction。
4. **Pruning/Override**: 寫入前比對該月份是否已有 `status = MANUAL` 的紀錄，若有則保留原手動設定（Override）不被覆蓋。
5. **Release Lock**: 釋放 Redis 鎖。

## 六、 開發里程碑 (Milestones)

*   **M1: Schema & Core Engine (Week 1)** ✅
    *   建立 Rust 後端基礎架構 (Axum + SQLx)。
    *   建立 PostgreSQL Schema。
    *   實作薪資扣繳與勞健保運算。
*   **M2: Offline-First Sync & Budget Scheduler (Week 2)**
    *   開發前端 (React Native) 本地資料庫與 Sync 機制。
    *   開發後端 `/api/sync` 端點與 LWW 衝突解決邏輯。
    *   開發長期預算批次寫入、剪裁 (Pruning) 邏輯與 Redis 鎖。
*   **M3: Asset & External API (Week 3)**
    *   整合外部 API 抓取股價與匯率。
    *   實作 RSU 模組（預估 vs 實領邏輯）。
*   **M4: Client App UI/UX (Week 4)**
    *   完善 React Native 畫面（薪資輸入、預算列表、報表圖表）。
