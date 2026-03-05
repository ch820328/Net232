import React from 'react';
if (typeof global === 'undefined') {
    (window as any).global = window;
}
console.log('[RootLayout] Loading...');
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DatabaseProvider } from '@nozbe/watermelondb/react';
import database from '../src/db';
import { colors } from '../src/theme';
import { useSyncManager } from '../src/hooks/useSyncManager';

// Mounts the pull interval + app foreground listener for the entire app
function SyncProvider({ children }: { children: React.ReactNode }) {
    useSyncManager({ intervalMs: 30_000 }); // pull every 30 s
    return <>{children}</>;
}

export default function RootLayout() {
    return (
        <DatabaseProvider database={database}>
            <SyncProvider>
                <StatusBar style="dark" backgroundColor={colors.background} />
                <Stack screenOptions={{ headerShown: false }}>
                    <Stack.Screen name="(tabs)" />
                </Stack>
            </SyncProvider>
        </DatabaseProvider>
    );
}
