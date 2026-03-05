import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { withObservables } from '@nozbe/watermelondb/react';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../../src/theme';
import { Card, SectionTitle, Amount, Tag, Divider } from '../../src/components/ui';
import { BudgetEntry, SalaryProfile } from '../../src/db/models';
import { AddEntryModal } from '../../src/components/AddEntryModal';
import { upsertBudgetEntry, deleteBudgetEntry } from '../../src/db/writes';
import { Ionicons } from '@expo/vector-icons';
import { syncWithServer } from '../../src/db/syncService';

const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH_IDX = new Date().getMonth();

interface EnhancedProps {
    allEntries: BudgetEntry[];
    profiles: SalaryProfile[];
}

function BudgetScreenBase({ allEntries, profiles }: EnhancedProps) {
    const router = useRouter();
    const [selectedMonthIdx, setSelectedMonthIdx] = useState(CURRENT_MONTH_IDX);
    const [modalVisible, setModalVisible] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    // Format selected month as 'YYYY-MM' for filtering
    const selectedMonthStr = `${CURRENT_YEAR}-${(selectedMonthIdx + 1).toString().padStart(2, '0')}`;

    const monthEntries = allEntries.filter(e => e.month === selectedMonthStr);
    const totalExpenses = monthEntries.reduce((s, e) => s + e.amount, 0);

    const profile = profiles[0];
    const netPay = profile ? profile.netPay : 0;
    const userId = profile ? (profile as any).userId : 'demo-user';

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await syncWithServer();
        } finally {
            setRefreshing(false);
        }
    };

    const handleDelete = (id: string, category: string) => {
        Alert.alert(
            '刪除項目',
            `確定要刪除「${category}」嗎？`,
            [
                { text: '取消', style: 'cancel' },
                { text: '刪除', style: 'destructive', onPress: () => deleteBudgetEntry(id) },
            ]
        );
    };

    const handleSaveEntry = async (category: string, amount: number) => {
        await upsertBudgetEntry({
            userId,
            month: selectedMonthStr,
            categoryId: category,
            amount: -Math.abs(amount), // Ensure negative for expenses
            status: 'MANUAL',
        });
        setModalVisible(false);
    };

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <View style={styles.header}>
                <View>
                    <Text style={styles.title}>預算規劃 ({CURRENT_YEAR})</Text>
                </View>
                <TouchableOpacity onPress={() => router.push('/budget-rules')} style={styles.rulesBtn}>
                    <Ionicons name="settings-outline" size={20} color={colors.primary} />
                    <Text style={styles.rulesBtnText}>週期設定</Text>
                </TouchableOpacity>
            </View>

            {/* Month Selector */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.monthRow}
            >
                {MONTHS.map((m, i) => (
                    <TouchableOpacity
                        key={i}
                        onPress={() => setSelectedMonthIdx(i)}
                        style={[styles.monthBtn, i === selectedMonthIdx && styles.monthBtnActive]}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.monthLabel, i === selectedMonthIdx && styles.monthLabelActive]}>
                            {m}
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                }
            >
                {/* Summary */}
                <Card style={styles.summaryCard}>
                    <SectionTitle style={{ color: colors.warmNeutral }}>本月預算合計</SectionTitle>
                    <Amount
                        value={Math.abs(totalExpenses)}
                        size="2xl"
                        variant="negative"
                        style={{ color: colors.textInverse }}
                    />
                </Card>

                {/* Items */}
                <Card>
                    <SectionTitle>支出項目 (長按可刪除)</SectionTitle>
                    {monthEntries.length > 0 ? (
                        monthEntries.map((item, i) => (
                            <TouchableOpacity
                                key={item.id}
                                onLongPress={() => handleDelete(item.id, item.categoryId)}
                                delayLongPress={500}
                                activeOpacity={0.6}
                            >
                                <View style={styles.itemRow}>
                                    <View style={styles.itemLeft}>
                                        <Text style={styles.itemLabel}>{item.categoryId}</Text>
                                        <View style={styles.itemTags}>
                                            <Tag label={item.status} variant={item.status === 'AUTO' ? 'info' : 'neutral'} />
                                        </View>
                                    </View>
                                    <Text style={[styles.itemAmount, { color: colors.danger }]}>
                                        {item.amount.toLocaleString()}
                                    </Text>
                                </View>
                                {i < monthEntries.length - 1 && <Divider style={{ marginVertical: spacing.sm }} />}
                            </TouchableOpacity>
                        ))
                    ) : (
                        <Text style={styles.emptyText}>本月尚無預算項目。</Text>
                    )}
                </Card>

                {/* Net After Budget */}
                <Card style={{ backgroundColor: colors.surfaceAlt }}>
                    <SectionTitle>月度收支</SectionTitle>
                    <View style={styles.netRow}>
                        <Text style={styles.netLabel}>薪資實領</Text>
                        <Text style={[styles.netValue, { color: colors.success }]}>
                            +{netPay.toLocaleString()}
                        </Text>
                    </View>
                    <View style={styles.netRow}>
                        <Text style={styles.netLabel}>預算支出</Text>
                        <Text style={[styles.netValue, { color: colors.danger }]}>
                            {totalExpenses.toLocaleString()}
                        </Text>
                    </View>
                    <Divider />
                    <View style={styles.netRow}>
                        <Text style={[styles.netLabel, { fontWeight: fontWeight.bold, color: colors.textPrimary }]}>月度結餘</Text>
                        <Amount value={netPay + totalExpenses} size="lg" variant={netPay + totalExpenses > 0 ? 'positive' : 'negative'} />
                    </View>
                </Card>

                <View style={{ height: spacing.xl * 2 }} />
            </ScrollView>

            {/* FAB */}
            <TouchableOpacity
                style={styles.fab}
                onPress={() => setModalVisible(true)}
                activeOpacity={0.8}
            >
                <Ionicons name="add" size={32} color={colors.textInverse} />
            </TouchableOpacity>

            <AddEntryModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onSave={handleSaveEntry}
            />
        </View>
    );
}

const enhance = withObservables([], ({ database }: { database: any }) => ({
    allEntries: database.collections.get('budget_entries').query().observe(),
    profiles: database.collections.get('salary_profiles').query().observe(),
}));

const BudgetScreenEnhanced = enhance(BudgetScreenBase as any);

export default function BudgetScreen() {
    const { useDatabase } = require('@nozbe/watermelondb/react');
    const database = useDatabase();
    return <BudgetScreenEnhanced database={database} />;
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.xl,
        paddingBottom: spacing.sm,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    title: { fontSize: fontSize['2xl'], fontWeight: fontWeight.bold, color: colors.textPrimary },
    rulesBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        padding: spacing.xs,
        backgroundColor: colors.primaryLight,
        borderRadius: radius.md,
    },
    rulesBtnText: {
        fontSize: fontSize.xs,
        color: colors.primaryDark,
        fontWeight: fontWeight.semibold,
    },
    monthRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.sm },
    monthBtn: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
        backgroundColor: colors.surfaceAlt,
    },
    monthBtnActive: { backgroundColor: colors.primary },
    monthLabel: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: fontWeight.medium },
    monthLabelActive: { color: colors.textInverse },
    scroll: { padding: spacing.lg, gap: spacing.md },
    summaryCard: { backgroundColor: colors.caramel },
    itemRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    itemLeft: { flex: 1, gap: 4 },
    itemTags: { flexDirection: 'row', gap: spacing.xs },
    itemLabel: { fontSize: fontSize.base, color: colors.textPrimary, marginBottom: 2 },
    itemAmount: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, marginLeft: spacing.md },
    netRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 6,
    },
    netLabel: { fontSize: fontSize.base, color: colors.textSecondary },
    netValue: { fontSize: fontSize.base, fontWeight: fontWeight.semibold },
    emptyText: { color: colors.textTertiary, textAlign: 'center', paddingVertical: 20 },
    fab: {
        position: 'absolute',
        bottom: spacing.lg,
        right: spacing.lg,
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.lg,
    },
});
