import { synchronize } from '@nozbe/watermelondb/sync';
import database from './index';
import { checkAndGenerateSalary } from './writes';

const API_BASE = __DEV__ ? 'http://10.140.100.50:11000' : 'https://api.net232.app';

// ── State ─────────────────────────────────────────────────────────────────────
let _isPushing = false;
let _isPulling = false;
let _pullTimer: ReturnType<typeof setInterval> | null = null;
let _pullIntervalMs = 30_000; // default 30s

// Listeners for UI feedback
type SyncStatus = 'idle' | 'pushing' | 'pulling' | 'error';
type StatusListener = (status: SyncStatus, error?: string) => void;
const _listeners = new Set<StatusListener>();

export function onSyncStatus(fn: StatusListener) {
    _listeners.add(fn);
    return () => _listeners.delete(fn);
}
function _emit(status: SyncStatus, error?: string) {
    _listeners.forEach(fn => fn(status, error));
}

// ── Low-level sync ─────────────────────────────────────────────────────────────
async function _doSync(pushOnly = false) {
    await synchronize({
        database,
        pullChanges: async ({ lastPulledAt }) => {
            if (pushOnly) {
                // Return empty changes and keep current timestamp
                return { changes: {}, timestamp: lastPulledAt ?? Date.now() };
            }
            const res = await fetch(`${API_BASE}/api/sync`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ last_pulled_at: lastPulledAt ?? 0, changes: null }),
            });
            if (!res.ok) throw new Error(`Pull ${res.status}: ${await res.text()}`);
            const { changes, timestamp, market_data } = await res.json();

            if (market_data) {
                const { marketStore } = require('./marketStore');
                marketStore.update(
                    parseFloat(market_data.smci_price_usd),
                    parseFloat(market_data.usd_twd_rate),
                    market_data.smci_history?.map((p: any) => ({ date: p.date, value: parseFloat(p.value) })),
                    market_data.usd_twd_history?.map((p: any) => ({ date: p.date, value: parseFloat(p.value) }))
                );
            }

            return { changes, timestamp };
        },
        pushChanges: async ({ changes, lastPulledAt }) => {
            const anyChange = Object.values(changes).some(
                (t: any) => t.created.length + t.updated.length + t.deleted.length > 0
            );
            if (!anyChange) return;
            const res = await fetch(`${API_BASE}/api/sync`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ last_pulled_at: lastPulledAt, changes }),
            });
            if (!res.ok) throw new Error(`Push ${res.status}: ${await res.text()}`);
        },
    });
}

// ── Push: called immediately after any local write ─────────────────────────────
export async function pushChanges(): Promise<void> {
    if (_isPushing) return;
    _isPushing = true;
    _emit('pushing');
    try {
        await _doSync(/* pushOnly */ true);
        _emit('idle');
    } catch (e: any) {
        console.error('[Sync] Push failed:', e.message);
        _emit('error', e.message);
    } finally {
        _isPushing = false;
    }
}

// ── Pull: called on interval or user action (app focus) ───────────────────────
export async function pullChanges(): Promise<void> {
    if (_isPulling || _isPushing) return;
    _isPulling = true;
    _emit('pulling');
    try {
        await _doSync(/* pushOnly */ false);
        await checkAndGenerateSalary();
        _emit('idle');
    } catch (e: any) {
        console.error('[Sync] Pull failed:', e.message);
        _emit('error', e.message);
    } finally {
        _isPulling = false;
    }
}

// ── Full sync (Push then Pull) ─────────────────────────────────────────────────
export async function syncWithServer(): Promise<void> {
    if (_isPushing || _isPulling) return;
    await pushChanges();
    await pullChanges();
}

// ── Interval manager ──────────────────────────────────────────────────────────
export function startPullInterval(intervalMs = 30_000): void {
    stopPullInterval();
    _pullIntervalMs = Math.max(10_000, Math.min(60_000, intervalMs)); // clamp 10–60s
    console.log(`[Sync] Pull interval started: ${_pullIntervalMs / 1000}s`);
    _pullTimer = setInterval(() => { pullChanges(); }, _pullIntervalMs);
}

export function stopPullInterval(): void {
    if (_pullTimer) {
        clearInterval(_pullTimer);
        _pullTimer = null;
        console.log('[Sync] Pull interval stopped.');
    }
}
