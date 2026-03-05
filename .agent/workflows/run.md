---
description: 專案基礎啟動 (Backend + DB)
---

# 啟動專案

1. 啟動 PostgreSQL, Redis, Rust Backend Server (含 Hot Reload), 以及 React Native Frontend (含 Web 啟動)
```bash
cd /home/Net232/docker
docker compose up -d
```

2. 執行資料庫 Migration
// turbo
```bash
cd /home/Net232/docker
docker compose exec net232_server sqlx migrate run
```

3. 執行 Frontend 開發指令 (例如安裝套件)
// turbo
```bash
cd /home/Net232/docker
docker compose exec net232_client npm install
```

> **注意**: 因為使用了 Docker Compose，所有指令都必須在 Docker Container 內執行。不要在 Host 本機執行 `npm` 或 `cargo`。Rust 伺服器會在 `net232_server` 內以 `cargo watch` 自動熱重載。React Native Frontend 則在 `net232_client` 內執行。

