import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { startPullInterval, stopPullInterval, pullChanges, onSyncStatus } from '../db/syncService';

interface SyncManagerOptions {
    /** Pull interval in milliseconds. Clamped 10s–60s. Default 30s. */
    intervalMs?: number;
}

/** Sync status exposed to UI */
export type SyncState = 'idle' | 'pushing' | 'pulling' | 'error';

/**
 * useSyncManager – mount this once in the root layout (or any parent).
 *
 * Behaviour:
 *  • Starts a background pull timer (default 30 s).
 *  • When the app returns to foreground, triggers an immediate pull.
 *  • Exposes syncState for optional UI indicators.
 */
export function useSyncManager({ intervalMs = 30_000 }: SyncManagerOptions = {}) {
    const [syncState, setSyncState] = useState<SyncState>('idle');
    const appStateRef = useRef<AppStateStatus>(AppState.currentState);

    useEffect(() => {
        // Subscribe to sync status updates from the service layer
        const unsub = onSyncStatus((status, _err) => {
            setSyncState(status as SyncState);
        });

        // Start periodic pull
        startPullInterval(intervalMs);

        // Pull immediately on mount (first open)
        pullChanges();

        // Pull when app comes back to foreground
        const appStateSub = AppState.addEventListener('change', (next: AppStateStatus) => {
            if (
                appStateRef.current.match(/inactive|background/) &&
                next === 'active'
            ) {
                console.log('[SyncManager] App foregrounded — pulling changes');
                pullChanges();
            }
            appStateRef.current = next;
        });

        return () => {
            stopPullInterval();
            appStateSub.remove();
            unsub();
        };
    }, [intervalMs]);

    return { syncState };
}
