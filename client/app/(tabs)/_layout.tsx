import { Tabs } from 'expo-router';
import { colors, fontSize, fontWeight } from '../../src/theme';

export default function TabLayout() {
    return (
        <Tabs
            screenOptions={{
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textTertiary,
                tabBarStyle: {
                    backgroundColor: colors.surface,
                    borderTopColor: colors.borderLight,
                    borderTopWidth: 1,
                    height: 60,
                    paddingBottom: 8,
                },
                tabBarLabelStyle: {
                    fontSize: fontSize.xs,
                    fontWeight: fontWeight.medium,
                },
                headerShown: false,
            }}
        >
            <Tabs.Screen
                name="index"
                options={{ title: '總覽', tabBarIcon: ({ color }) => <TabIcon emoji="○" color={color} /> }}
            />
            <Tabs.Screen
                name="income"
                options={{ title: '收入模板', tabBarIcon: ({ color }) => <TabIcon emoji="¥" color={color} /> }}
            />
            <Tabs.Screen
                name="assets"
                options={{ title: '資產', tabBarIcon: ({ color }) => <TabIcon emoji="$" color={color} /> }}
            />
            <Tabs.Screen
                name="budget"
                options={{ title: '預算', tabBarIcon: ({ color }) => <TabIcon emoji="≈" color={color} /> }}
            />
        </Tabs>
    );
}

function TabIcon({ emoji, color }: { emoji: string; color: string }) {
    const { Text } = require('react-native');
    return <Text style={{ fontSize: 18, color }}>{emoji}</Text>;
}
