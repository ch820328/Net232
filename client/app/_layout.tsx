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

import { seedDefaultSalaryProfile, seedDefaultGroups, seedCompleteUserRules } from '../src/db/writes';

// Mounts the pull interval + app foreground listener for the entire app
function SyncProvider({ children }: { children: React.ReactNode }) {
    useSyncManager({ intervalMs: 30_000 }); // pull every 30 s
    React.useEffect(() => {
        const init = async () => {
            await seedDefaultSalaryProfile();
            await seedDefaultGroups();
            await seedCompleteUserRules();
        };
        init();
    }, []);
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
