# Net232 Project TODO

## 🚀 Features & Logic
- [x] **RSU Market Data Integration**: Replace mocked market data in `marketStore.ts` with real API calls (e.g., Alpha Vantage, Yahoo Finance) integrated via the Rust backend.
- [x] **Long-term Budget Generation**: Implement the 60-month budget generation logic in the Rust backend as described in the Tech Spec.
- [x] **Redis Lock Integration**: Implement the distributed lock for budget generation to prevent race conditions.
- [x] **Pruning/Override Logic**: Implement the budget pruning logic when recurring rules are modified.
- [x] **Tax Estimation Engine**: Refine the tax estimation formulas in `rsu.rs` and the frontend dashboard to match Taiwan 114 specific tax codes.

## 🎨 UI/UX Improvements
- [x] **Salary Edit Modal**: Add missing fields (`foodAllowance`, `welfare`).
- [x] **RSU Detail View**: Add more details for individual vesting events (e.g., share price history).
- [x] **Dashboard Charts**: Implement the "Future 5-year Cashflow" line chart using a library like `react-native-wagmi-charts` or `react-native-gifted-charts`.
- [x] **Budget Recurring Rules UI**: Create a screen to manage recurring budget rules (e.g., "Annual Insurance", "Bi-monthly Electricity").

## 🛠️ Maintenance & Refactoring
- [ ] **Sync Error Handling**: Improve user feedback when sync fails (e.g., retry button, more specific error messages).
- [ ] **Type Sharing**: Explore shared types between Rust and TypeScript (e.g., using `specta` or manual DTO alignment).
- [ ] **Test Coverage**: Add integration tests for the `/api/sync` endpoint in Rust.

## ✅ Completed
- [x] Initial React Native scaffolding.
- [x] WatermelonDB Offline-First setup.
- [x] Cargo (Rust) + Axum backend basic structure.
- [x] Basic LWW Sync Mechanism.
