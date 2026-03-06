import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { withObservables } from '@nozbe/watermelondb/react';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../../src/theme';
import { Card, SectionTitle, Amount, Tag, Divider } from '../../src/components/ui';
import { BudgetEntry, BudgetGroup, SalaryProfile } from '../../src/db/models';
import { AddEntryModal } from '../../src/components/AddEntryModal';
import { GroupModal } from '../../src/components/GroupModal';
import { getDeviceId } from '../../src/utils/deviceId';
import { upsertBudgetEntry, deleteBudgetEntry, upsertBudgetGroup, deleteBudgetGroup, checkAndGenerateSalary, normalizeBudgetGroupOrphans } from '../../src/db/writes';
import { Ionicons } from '@expo/vector-icons';
import { syncWithServer, pushChanges } from '../../src/db/syncService';
import dayjs from 'dayjs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';

const CURRENT_DATE = dayjs();

interface EnhancedProps {
    allEntries: BudgetEntry[];
    profiles: SalaryProfile[];
    groups: BudgetGroup[];
}

function BudgetScreenBase({ allEntries, profiles, groups }: EnhancedProps) {
    const router = useRouter();
    const [selectedMonth, setSelectedMonth] = useState(CURRENT_DATE.startOf('month'));
    const [modalVisible, setModalVisible] = useState(false);
    const [editingEntry, setEditingEntry] = useState<BudgetEntry | null>(null);
    const [groupModalVisible, setGroupModalVisible] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    React.useEffect(() => {
        // Trigger auto-regeneration and sync on mount
        const initData = async () => {
            await normalizeBudgetGroupOrphans();
            await checkAndGenerateSalary();
            pushChanges().catch(console.error);
        };
        initData();
    }, []);

    const selectedMonthStr = selectedMonth.format('YYYY-MM');
    const monthEntries = allEntries.filter(e => e.month === selectedMonthStr);


    const profile = profiles[0];
    const netPay = profile ? profile.netPay : 0;
    // We fetch a definitive user ID during async operations if profile doesn't exist yet

    // Group entries by group_id
    const groupMap = new Map<string, BudgetGroup>();
    groups.forEach(g => groupMap.set(g.id, g));

    let estimatedExpenses = 0;
    let actualExpenses = 0;
    let otherIncome = 0;
    const incomeEntries: BudgetEntry[] = [];
    const expenseEntries: BudgetEntry[] = [];

    const salaryEntries: BudgetEntry[] = [];

    monthEntries.forEach(entry => {
        const isTaxWithheld = entry.categoryId.startsWith('預扣所得稅 (');
        const isIncome = entry.amount > 0;
        const isSalaryComponent = entry.categoryId.startsWith('薪資:');

        if (isSalaryComponent) {
            salaryEntries.push(entry);
        } else if (isIncome) {
            incomeEntries.push(entry);
            otherIncome += entry.amount;
        } else {
            expenseEntries.push(entry);
            if (!isTaxWithheld) {
                estimatedExpenses += Math.abs(entry.amount);
                if (entry.status === 'MANUAL') {
                    actualExpenses += Math.abs(entry.amount);
                }
            }
        }
    });

    const sortEntries = (a: BudgetEntry, b: BudgetEntry) => {
        const groupA = groupMap.get(a.groupId || '')?.name || (a.categoryId.startsWith('薪資:') ? '薪資' : '其他');
        const groupB = groupMap.get(b.groupId || '')?.name || (b.categoryId.startsWith('薪資:') ? '薪資' : '其他');
        if (groupA !== groupB) return groupA.localeCompare(groupB);
        if (a.categoryId !== b.categoryId) return a.categoryId.localeCompare(b.categoryId);
        return Math.abs(b.amount) - Math.abs(a.amount);
    };

    incomeEntries.sort(sortEntries);
    expenseEntries.sort(sortEntries);
    salaryEntries.sort(sortEntries);

    const groupEstimatedTotals = new Map<string, number>();
    expenseEntries.forEach(e => {
        const isTaxWithheld = e.categoryId.startsWith('預扣所得稅 (');
        if (isTaxWithheld) return;
        const gId = e.groupId || 'other';
        groupEstimatedTotals.set(gId, (groupEstimatedTotals.get(gId) || 0) + Math.abs(e.amount));
    });

    const netSurplus = netPay + otherIncome - estimatedExpenses;




    const onRefresh = async () => {
        setRefreshing(true);
        try { await syncWithServer(); } finally { setRefreshing(false); }
    };

    const handleDelete = (id: string, category: string) => {
        Alert.alert('刪除項目', `確定要刪除「${category}」嗎？`, [
            { text: '取消', style: 'cancel' },
            { text: '刪除', style: 'destructive', onPress: () => deleteBudgetEntry(id) },
        ]);
    };

    const handleDeleteGroup = (group: BudgetGroup) => {
        Alert.alert('刪除群組', `確定要刪除「${group.name}」群組嗎？\n（群組內的項目不會被刪除）`, [
            { text: '取消', style: 'cancel' },
            { text: '刪除', style: 'destructive', onPress: () => deleteBudgetGroup(group.id) },
        ]);
    };

    const handleSaveEntry = async (category: string, amount: number, isIncome: boolean, taxWithheld?: number, groupId?: string, existingId?: string) => {
        const dId = profile ? (profile as any).userId : await getDeviceId();
        // Pay / Expense should be negative, Income should be positive
        const finalAmount = isIncome ? Math.abs(amount) : -Math.abs(amount);

        let targetGroupId = groupId;
        if (!targetGroupId && !isIncome) {
            const otherGroup = groups.find(g => g.name === '其他');
            if (otherGroup) targetGroupId = otherGroup.id;
        }

        await upsertBudgetEntry({
            id: existingId,
            userId: dId,
            month: selectedMonthStr,
            categoryId: category,
            amount: finalAmount,
            status: existingId ? 'MANUAL' : 'MANUAL', // Marking as manual once edited
            groupId: targetGroupId,
        });

        if (isIncome && taxWithheld && taxWithheld > 0) {
            await upsertBudgetEntry({
                userId: dId,
                month: selectedMonthStr,
                categoryId: `預扣所得稅 (${category})`,
                amount: -Math.abs(taxWithheld),
                status: 'MANUAL',
            });
        }

        setModalVisible(false);
        setEditingEntry(null);
    };

    const handleSaveGroup = async (data: { id?: string; name: string; color: string }) => {
        const dId = await getDeviceId();
        await upsertBudgetGroup({
            id: data.id,
            userId: dId,
            name: data.name,
            color: data.color,
            sortOrder: groups.length,
        });
    };

    const nextMonth = () => setSelectedMonth(selectedMonth.add(1, 'month'));
    const prevMonth = () => setSelectedMonth(selectedMonth.subtract(1, 'month'));
    const isCurrentMonth = selectedMonth.format('YYYY-MM') === CURRENT_DATE.format('YYYY-MM');

    const renderEntryRow = (item: BudgetEntry, i: number, total: number) => {
        let tagEl = null;
        if (item.groupId && groupMap.has(item.groupId)) {
            const grp = groupMap.get(item.groupId)!;
            tagEl = (
                <View style={{ backgroundColor: grp.color || colors.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginRight: 6 }}>
                    <Text style={{ color: colors.textInverse, fontSize: 10, fontWeight: 'bold' }}>{grp.name}</Text>
                </View>
            );
        }

        return (
            <TouchableOpacity
                key={item.id}
                onPress={() => {
                    setEditingEntry(item);
                    setModalVisible(true);
                }}
                onLongPress={() => handleDelete(item.id, item.categoryId)}
                delayLongPress={1000}
                activeOpacity={0.6}
            >
                <View style={styles.itemRow}>
                    <View style={styles.itemLeft}>
                        {item.status === 'AUTO' && <Text style={styles.autoBadge}>預估</Text>}
                        {tagEl}
                        <Text style={styles.itemCategory}>{item.categoryId}</Text>
                    </View>
                    <Text style={[styles.itemAmount, { color: item.amount > 0 ? colors.success : colors.danger }]}>
                        {item.amount > 0 ? '+' : ''}{Math.abs(item.amount).toLocaleString()}
                    </Text>
                </View>
                {i < total - 1 && <Divider style={{ marginVertical: spacing.sm }} />}
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <View style={styles.header}>
                <View style={styles.monthSelector}>
                    <TouchableOpacity onPress={prevMonth} style={styles.monthArrow}>
                        <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                    <View style={{ alignItems: 'center' }}>
                        <Text style={styles.title}>{selectedMonth.format('YYYY 年 M 月')}</Text>
                        {isCurrentMonth && <Text style={styles.subtitle}>本月</Text>}
                    </View>
                    <TouchableOpacity onPress={nextMonth} style={styles.monthArrow}>
                        <Ionicons name="chevron-forward" size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <TouchableOpacity onPress={() => setGroupModalVisible(true)} style={styles.rulesBtn}>
                        <Ionicons name="layers-outline" size={12} color={colors.primary} />
                        <Text style={styles.rulesBtnText}>群組</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => router.push('/budget-rules')} style={styles.rulesBtn}>
                        <Ionicons name="settings-outline" size={12} color={colors.primary} />
                        <Text style={styles.rulesBtnText}>週期</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                }
            >
                {/* Monthly Progress Summary */}
                <Card style={styles.summaryCard}>
                    <SectionTitle style={{ color: colors.caramel }}>月度收支</SectionTitle>

                    <View style={styles.summaryRow}>
                        <View>
                            <Text style={styles.summaryLabel}>薪資實領</Text>
                            {salaryEntries.map(s => (
                                <Text key={s.id} style={{ fontSize: 12, color: colors.caramel, opacity: 0.7 }}>
                                    • {s.categoryId}: {s.amount > 0 ? '+' : ''}{Math.abs(s.amount).toLocaleString()}
                                </Text>
                            ))}
                        </View>
                        <Text style={[styles.summaryValue, { color: colors.success }]}>+{netPay.toLocaleString()}</Text>
                    </View>


                    <View style={styles.summaryRow}>
                        <View>
                            <Text style={styles.summaryLabel}>本月預估支出</Text>
                            {[...groups].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)).map(g => {
                                const total = groupEstimatedTotals.get(g.id) || 0;
                                if (total === 0 && g.name !== '其他') return null;
                                return (
                                    <Text key={g.id} style={{ fontSize: 12, color: colors.caramel, opacity: 0.7 }}>
                                        • {g.name}: {total.toLocaleString()}
                                    </Text>
                                );
                            })}
                        </View>
                        <Text style={[styles.summaryValue, { color: colors.textPrimary, opacity: 0.7 }]}>-{estimatedExpenses.toLocaleString()}</Text>
                    </View>


                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>本月實際支出</Text>
                        <Text style={[styles.summaryValue, { color: colors.danger }]}>-{actualExpenses.toLocaleString()}</Text>
                    </View>

                    <Divider style={{ marginVertical: spacing.sm, backgroundColor: 'rgba(255,255,255,0.1)' }} />

                    <View style={styles.summaryRow}>
                        <Text style={[styles.summaryLabel, { fontWeight: fontWeight.bold }]}>預計結餘</Text>
                        <Amount
                            value={netSurplus}
                            size="xl"
                            variant={netSurplus >= 0 ? 'positive' : 'negative'}
                            style={{ color: netSurplus >= 0 ? colors.success : colors.danger }}
                        />
                    </View>
                </Card>

                {/* Group Summary Chips */}
                <Card>
                    <SectionTitle>群組比例</SectionTitle>
                    <View style={styles.chipGrid}>
                        {groups.map(g => {
                            const gEntries = monthEntries.filter(e => e.groupId === g.id);
                            const gTotal = gEntries.reduce((s, e) => e.amount < 0 ? s + Math.abs(e.amount) : s, 0);
                            if (gTotal === 0 && g.name !== '其他') return null;

                            const totalExp = monthEntries.reduce((s, e) => (e.amount < 0 && !e.categoryId.startsWith('薪資:')) ? s + Math.abs(e.amount) : s, 0);
                            const pct = totalExp !== 0 ? Math.round((gTotal / totalExp) * 100) : 0;
                            return (
                                <TouchableOpacity
                                    key={g.id}
                                    style={[styles.chip, { borderColor: g.color || colors.border }]}
                                    onPress={() => { }}
                                    onLongPress={() => handleDeleteGroup(g)}
                                    delayLongPress={500}
                                >
                                    <View style={[styles.chipDot, { backgroundColor: g.color || colors.primary }]} />
                                    <View>
                                        <Text style={styles.chipName}>{g.name}</Text>
                                        <Text style={styles.chipAmount}>
                                            {Math.abs(gTotal).toLocaleString()} ({pct}%)
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </Card>

                {/* Income and Salary Items */}
                {incomeEntries.length > 0 && (
                    <Card style={{ marginBottom: spacing.md }}>
                        <SectionTitle>收入與薪資 (長按可刪除)</SectionTitle>
                        {incomeEntries.map((item, i) => renderEntryRow(item, i, incomeEntries.length))}
                    </Card>
                )}

                {/* Expense Items */}
                {expenseEntries.length > 0 && (
                    <Card style={{ marginBottom: spacing.md }}>
                        <SectionTitle>支出明細 (長按可刪除)</SectionTitle>
                        {expenseEntries.map((item, i) => renderEntryRow(item, i, expenseEntries.length))}
                    </Card>
                )}

                {monthEntries.length === 0 && (
                    <Card>
                        <Text style={styles.emptyText}>本月尚無預算項目。</Text>
                    </Card>
                )}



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
                onClose={() => {
                    setModalVisible(false);
                    setEditingEntry(null);
                }}
                onSave={handleSaveEntry}
                groups={groups}
                initialData={editingEntry}
            />
            <GroupModal
                visible={groupModalVisible}
                onClose={() => setGroupModalVisible(false)}
                onSave={handleSaveGroup}
                groups={groups}
                onDelete={(id) => {
                    const group = groups.find(g => g.id === id);
                    if (group) handleDeleteGroup(group);
                }}
            />


        </View>
    );
}

const enhance = withObservables([], ({ database }: { database: any }) => ({
    allEntries: database.collections.get('budget_entries').query().observe(),
    profiles: database.collections.get('salary_profiles').query().observe(),
    groups: database.collections.get('budget_groups').query().observe(),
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
        paddingHorizontal: spacing.sm,
        backgroundColor: colors.primaryLight,
        borderRadius: radius.md,
    },
    rulesBtnText: {
        fontSize: fontSize.xs,
        color: colors.primaryDark,
        fontWeight: fontWeight.semibold,
    },
    monthSelector: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.md,
    },
    monthArrow: {
        padding: spacing.xs,
    },
    subtitle: {
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        marginTop: 2,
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
    summaryCard: { backgroundColor: colors.warmNeutral },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 2,
    },
    summaryLabel: {
        fontSize: fontSize.sm,
        color: colors.caramel,
        opacity: 0.9,
    },
    summaryValue: {
        fontSize: fontSize.base,
        fontWeight: fontWeight.bold,
    },
    chipGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        backgroundColor: colors.background,
    },
    chipDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    chipName: {
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        fontWeight: fontWeight.medium,
    },
    chipAmount: {
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    groupHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    groupTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    groupDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    groupTotal: {
        fontSize: fontSize.base,
        fontWeight: fontWeight.semibold,
    },
    itemRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    itemLeft: { flex: 1, gap: 4, flexDirection: 'row', alignItems: 'center' },
    itemCategory: { fontSize: fontSize.base, color: colors.textPrimary },
    autoBadge: {
        fontSize: 10,
        backgroundColor: colors.infoBg,
        color: colors.info,
        paddingHorizontal: 4,
        paddingVertical: 2,
        borderRadius: 4,
        overflow: 'hidden',
        fontWeight: 'bold'
    },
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
