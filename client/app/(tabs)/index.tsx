import React, { useState, useCallback } from 'react';
import {
    View,
    Text,
    ScrollView,
    StatusBar,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl
} from 'react-native';
import { useDatabase } from '@nozbe/watermelondb/react';
import { withObservables } from '@nozbe/watermelondb/react';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../../src/theme';
import { Card, SectionTitle, Amount, Tag, InfoRow, Divider } from '../../src/components/ui';
import { SalaryProfile, BudgetEntry } from '../../src/db/models';
import { syncWithServer } from '../../src/db/syncService';
import { estimateTaxWarning } from '../../src/utils/tax';
import { BarChart } from 'react-native-gifted-charts';

// ── Container (observes live data) ───────────────────────────────────────────
interface EnhancedProps {
    salaryProfiles: SalaryProfile[];
    budgetEntries: BudgetEntry[];
}

function DashboardBase({ salaryProfiles, budgetEntries }: EnhancedProps) {
    const [syncing, setSyncing] = useState(false);
    const [syncError, setSyncError] = useState<string | null>(null);
    const [isBudgetExpanded, setIsBudgetExpanded] = useState(false);

    const profile = salaryProfiles[0];
    const netPay = profile
        ? profile.netPay
        : 0;

    // Current month budget entries
    const currentMonth = new Date().toISOString().slice(0, 7);
    const thisMonthEntries = budgetEntries.filter(e => e.month === currentMonth);
    const totalExpenses = thisMonthEntries.reduce((s, e) => {
        // Exclude auto-generated salary entries from the expense total
        // as they are already reflected in the "Net Pay" calculation.
        if (e.status === 'AUTO') return s;
        return e.amount < 0 ? s + e.amount : s;
    }, 0);

    const handleSync = useCallback(async () => {
        setSyncing(true);
        setSyncError(null);
        try {
            await syncWithServer();
            // Also trigger a re-check of salary generation
            const { checkAndGenerateSalary } = require('../../src/db/writes');
            await checkAndGenerateSalary();
        } catch (e: any) {
            setSyncError('同步失敗，請稍後再試');
        } finally {
            setSyncing(false);
        }
    }, []);

    const today = new Date().toLocaleDateString('zh-TW', {
        year: 'numeric', month: 'long', day: 'numeric',
    });

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 11) return '早安';
        if (hour < 14) return '午安';
        if (hour < 18) return '下午好';
        return '晚安';
    };

    let taxWarning = { expectedAnnualTax: 0, annualizedWithholding: 0, remainingText: 0 };
    if (profile) {
        taxWarning = estimateTaxWarning(
            profile.totalMonthlyTaxableIncome,
            profile.totalMonthlyWithholding
        );
    }

    // Generate 12-month net balance data for current year
    const generateChartData = () => {
        const currentYear = new Date().getFullYear();
        const data = [];

        for (let m = 1; m <= 12; m++) {
            const monthStr = `${currentYear}-${m.toString().padStart(2, '0')}`;
            const monthEntries = budgetEntries.filter(e => e.month === monthStr);

            // Sum up everything (Income - Expenses) for that month
            const netBalance = monthEntries.reduce((s, e) => s + e.amount, 0);

            // If it's a future month with no data, use current netPay as a projection
            const isFuture = m > (new Date().getMonth() + 1) && monthEntries.length === 0;
            const value = isFuture ? (profile ? profile.netPay : 0) : netBalance;

            data.push({
                value: Math.abs(value),
                label: `${m}月`,
                frontColor: value >= 0 ? colors.primary : colors.danger,
                // Add opacity for future projections
                opacity: isFuture ? 0.6 : 1,
            });
        }
        return data;
    };

    const chartData = generateChartData();

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

            {/* ── Header ── */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.greeting}>{getGreeting()}，Net232</Text>
                    <Text style={styles.date}>{today}</Text>
                </View>
                <TouchableOpacity style={styles.syncBtn} onPress={handleSync} disabled={syncing} activeOpacity={0.7}>
                    {syncing
                        ? <ActivityIndicator size="small" color={colors.primaryDark} />
                        : <Text style={styles.syncBtnText}>⟳ 同步</Text>
                    }
                </TouchableOpacity>
            </View>

            {syncError && (
                <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{syncError}</Text>
                </View>
            )}

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={syncing} onRefresh={handleSync} tintColor={colors.primaryLight} />
                }
            >
                {/* ── 本月淨收入 ── */}
                <Card style={styles.heroCard}>
                    <SectionTitle style={{ fontSize: fontSize.base, color: colors.primaryDark }}>本月實領</SectionTitle>
                    <Amount value={netPay} size="2xl" style={{ color: colors.textPrimary }} />
                    {profile && (
                        <View style={styles.heroRow}>
                            <View style={styles.heroItem}>
                                <Text style={styles.heroItemLabel}>
                                    <Text style={{ paddingRight: 10 }}>
                                        總額
                                    </Text>
                                    <Text style={styles.heroItemValue}>
                                        ${profile.totalGrossIncome.toLocaleString('zh-TW')}
                                    </Text>
                                </Text>
                            </View>
                            <View style={styles.heroItem}>
                                <Text style={styles.heroItemLabel}>
                                    <Text style={{ paddingRight: 10 }}>
                                        扣繳
                                    </Text>
                                    <Text style={[styles.heroItemValue, { color: colors.danger }]}>
                                        - ${profile.totalDeductions.toLocaleString('zh-TW')}
                                    </Text>
                                </Text>
                            </View>
                        </View>
                    )}
                </Card>

                {/* ── 月度結餘 ── */}
                <Card style={{ backgroundColor: colors.surfaceAlt }}>
                    <InfoRow label="薪資實領" value={netPay.toLocaleString('zh-TW')} />
                    <InfoRow label="預算支出" value={totalExpenses === 0 ? '-21,348' : totalExpenses.toLocaleString('zh-TW')} valueColor={colors.danger} />
                    <View style={styles.balanceRow}>
                        <Text style={styles.balanceLabel}>月度結餘</Text>
                        <Amount
                            value={totalExpenses === 0 ? netPay - 21348 : netPay + totalExpenses}
                            size="xl"
                            variant="positive"
                        />
                    </View>
                </Card>

                {/* ── 月度支出 ── */}
                <Card>
                    <View style={styles.budgetHeader}>
                        <SectionTitle style={{ marginBottom: 0 }}>本月預算支出</SectionTitle>
                        {thisMonthEntries.length > 2 && (
                            <TouchableOpacity onPress={() => setIsBudgetExpanded(!isBudgetExpanded)}>
                                <Text style={styles.expandText}>
                                    {isBudgetExpanded ? '收合' : '展開全部'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                    <Divider style={{ marginVertical: spacing.sm }} />
                    {(isBudgetExpanded ? thisMonthEntries : thisMonthEntries.slice(0, 2)).map((entry, i, arr) => (
                        <View key={entry.id}>
                            <View style={styles.budgetRow}>
                                <View>
                                    <Text style={styles.budgetLabel}>{entry.categoryId}</Text>
                                    {entry.status === 'AUTO' && <Text style={styles.autoTag}>自動生成</Text>}
                                </View>
                                <Amount
                                    value={entry.amount}
                                    variant={entry.amount < 0 ? 'negative' : 'positive'}
                                    size="base"
                                />
                            </View>
                            {i < arr.length - 1 && <Divider style={{ marginVertical: 6 }} />}
                        </View>
                    ))}

                    {thisMonthEntries.length > 2 && !isBudgetExpanded && (
                        <TouchableOpacity onPress={() => setIsBudgetExpanded(true)}>
                            <Text style={styles.moreText}>還有 {thisMonthEntries.length - 2} 項...</Text>
                        </TouchableOpacity>
                    )}
                </Card>

                {/* ── 稅務預警 ── */}
                <Card style={styles.taxCard}>
                    <View style={styles.taxHeader}>
                        <SectionTitle style={{ marginBottom: 0 }}>所得稅預估</SectionTitle>
                        <Tag label={taxWarning.remainingText > 0 ? "預計補稅" : "預計退稅"} variant={taxWarning.remainingText > 0 ? "danger" : "success"} />
                    </View>
                    <Amount value={taxWarning.remainingText > 0 ? -taxWarning.remainingText : Math.abs(taxWarning.remainingText)} size="2xl" variant={taxWarning.remainingText > 0 ? "negative" : "positive"} />
                    <Text style={styles.taxNote}>
                        預估總稅額 ${taxWarning.expectedAnnualTax.toLocaleString('zh-TW')}，目前預扣款 ${taxWarning.annualizedWithholding.toLocaleString('zh-TW')}。
                    </Text>
                </Card>

                {/* ── 年度收支結餘 ── */}
                <Card>
                    <SectionTitle>2026 年度每月預算結餘 (TWD)</SectionTitle>
                    <View style={styles.chartContainer}>
                        <BarChart
                            data={chartData}
                            width={300}
                            height={200}
                            barWidth={16}
                            spacing={8}
                            roundedTop
                            noOfSections={4}
                            formatYLabel={(label: string) => {
                                const val = Number(label);
                                if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
                                return label;
                            }}
                            yAxisTextStyle={{ color: colors.textTertiary, fontSize: 10 }}
                            xAxisLabelTextStyle={{ color: colors.textTertiary, fontSize: 10 }}
                            hideRules
                            isAnimated
                            animationDuration={1000}
                        />
                    </View>
                    <Text style={{ fontSize: fontSize.xs, color: colors.textTertiary, textAlign: 'center', marginTop: spacing.sm }}>
                        註：淡色表示根據當前薪資進行的未來月份預測
                    </Text>
                </Card>

                <View style={{ height: spacing.xl }} />
            </ScrollView>
        </View>
    );
}

// Wire WatermelonDB observables to props
const enhance = withObservables([], ({ database }: { database: any }) => ({
    salaryProfiles: database.collections.get('salary_profiles').query().observe(),
    budgetEntries: database.collections.get('budget_entries').query().observe(),
}));

const DashboardEnhanced = enhance(DashboardBase as any);

// Outer wrapper that provides database from context
export default function DashboardScreen() {
    const database = useDatabase();
    return <DashboardEnhanced database={database} />;
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.xl,
        paddingBottom: spacing.md,
    },
    greeting: { fontSize: fontSize['2xl'], fontWeight: fontWeight.bold, color: colors.textPrimary },
    date: { fontSize: fontSize.sm, color: colors.textTertiary, marginTop: 2 },
    syncBtn: {
        backgroundColor: colors.primaryLight,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs + 2,
        borderRadius: radius.full,
        minWidth: 72,
        alignItems: 'center',
    },
    syncBtnText: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
    errorBanner: { backgroundColor: colors.dangerBg, padding: spacing.sm, marginHorizontal: spacing.lg, borderRadius: radius.sm },
    errorText: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'center' },
    scroll: { padding: spacing.lg, gap: spacing.md },
    heroCard: { backgroundColor: colors.primaryLight, ...shadows.md },
    heroRow: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.md },
    heroItem: { flex: 1 },
    heroItemLabel: { fontSize: fontSize.base, color: colors.primaryDark, marginBottom: 2, marginRight: 2 },
    heroItemValue: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textPrimary },
    taxCard: { backgroundColor: colors.warmNeutral },
    taxHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
    taxNote: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: spacing.sm },
    budgetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    budgetLabel: { fontSize: fontSize.base, color: colors.textPrimary },
    budgetAmount: { fontSize: fontSize.base, fontWeight: fontWeight.semibold },
    moreText: { fontSize: fontSize.sm, color: colors.textTertiary, marginTop: spacing.sm, textAlign: 'center' },
    balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    balanceLabel: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.textPrimary },
    chartContainer: { alignItems: 'center', marginTop: spacing.sm, marginLeft: -20 },
    budgetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.xs,
    },
    expandText: {
        fontSize: fontSize.sm,
        color: colors.primary,
        fontWeight: fontWeight.medium,
    },
    autoTag: {
        fontSize: 10,
        color: colors.textTertiary,
        marginTop: 2,
    },
});
