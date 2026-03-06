import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { withObservables } from '@nozbe/watermelondb/react';
import { observer } from 'mobx-react-lite';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../../src/theme';
import { Card, SectionTitle, Amount, InfoRow, Divider, Tag } from '../../src/components/ui';
import { SalaryProfile, RsuGrant, RsuVesting } from '../../src/db/models';
import { getDeviceId } from '../../src/utils/deviceId';

import { SalaryEditModal } from '../../src/components/SalaryEditModal';
import { RsuSetupModal } from '../../src/components/RsuSetupModal';
import { MarketSettingsModal } from '../../src/components/MarketSettingsModal';
import { VestingEditModal } from '../../src/components/VestingEditModal';
import { upsertSalaryProfile, createRsuGrantWithVestings, updateRsuVesting, deleteRsuGrant } from '../../src/db/writes';
import { Ionicons } from '@expo/vector-icons';
import { syncWithServer } from '../../src/db/syncService';
import { marketStore } from '../../src/db/marketStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface EnhancedProps {
    profiles: SalaryProfile[];
    grants: RsuGrant[];
    vestings: RsuVesting[];
}

const IncomeScreenBase = observer(({ profiles, grants, vestings }: EnhancedProps) => {
    const [salaryModalVisible, setSalaryModalVisible] = useState(false);
    const [rsuModalVisible, setRsuModalVisible] = useState(false);
    const [marketModalVisible, setMarketModalVisible] = useState(false);
    const [editingVesting, setEditingVesting] = useState<any>(null);
    const [isVestingsExpanded, setIsVestingsExpanded] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const profile = profiles[0];
    const grant = grants[0];
    const { smciPriceUsd, usdTwdRate } = marketStore;

    // Authoritative Migration Logic
    React.useEffect(() => {
        const checkAndMigrate = async () => {
            const migrated = await AsyncStorage.getItem('has_migrated_rsu_v2');
            if (migrated === 'true') return;

            const deviceId = await getDeviceId();

            // Clear any old/broken ones first to start clean
            for (const g of grants) {
                await deleteRsuGrant(g.id);
            }

            // Seed fresh authoritative data
            // Grant 1
            await createRsuGrantWithVestings({
                userId: deviceId,
                ticker: 'RSU_2401',
                totalUnits: 2700,
                vestings: [
                    { vestDate: '2024-02-10', units: 670, status: 'VESTED' },
                    { vestDate: '2024-05-10', units: 160, status: 'VESTED' },
                    { vestDate: '2024-08-10', units: 170, status: 'VESTED' },
                    { vestDate: '2024-11-10', units: 170, status: 'VESTED' },
                    { vestDate: '2025-02-10', units: 170, status: 'VESTED' },
                    { vestDate: '2025-05-10', units: 170, status: 'PENDING' },
                    { vestDate: '2025-08-10', units: 170, status: 'PENDING' },
                    { vestDate: '2025-11-10', units: 170, status: 'PENDING' },
                    { vestDate: '2026-02-10', units: 170, status: 'PENDING' },
                    { vestDate: '2026-05-10', units: 170, status: 'PENDING' },
                    { vestDate: '2026-08-10', units: 170, status: 'PENDING' },
                    { vestDate: '2026-11-10', units: 170, status: 'PENDING' },
                    { vestDate: '2027-02-10', units: 170, status: 'PENDING' },
                ]
            });

            // Grant 2
            await createRsuGrantWithVestings({
                userId: deviceId,
                ticker: 'RSU_2601',
                totalUnits: 2059,
                vestings: [
                    { vestDate: '2026-02-10', units: 514, status: 'PENDING' },
                    { vestDate: '2026-05-10', units: 128, status: 'PENDING' },
                    { vestDate: '2026-08-10', units: 129, status: 'PENDING' },
                    { vestDate: '2026-11-10', units: 128, status: 'PENDING' },
                    { vestDate: '2027-02-10', units: 129, status: 'PENDING' },
                    { vestDate: '2027-05-10', units: 128, status: 'PENDING' },
                    { vestDate: '2027-08-10', units: 129, status: 'PENDING' },
                    { vestDate: '2027-11-10', units: 129, status: 'PENDING' },
                    { vestDate: '2028-02-10', units: 129, status: 'PENDING' },
                    { vestDate: '2028-05-10', units: 128, status: 'PENDING' },
                    { vestDate: '2028-08-10', units: 129, status: 'PENDING' },
                    { vestDate: '2028-11-10', units: 129, status: 'PENDING' },
                    { vestDate: '2029-02-10', units: 129, status: 'PENDING' },
                ]
            });

            await AsyncStorage.setItem('has_migrated_rsu_v2', 'true');
        };
        checkAndMigrate();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await syncWithServer();
        } finally {
            setRefreshing(false);
        }
    };

    const handleSaveSalary = async (data: any) => {
        const deviceId = await getDeviceId();
        await upsertSalaryProfile({
            id: profile?.id,
            userId: profile ? (profile as any).userId : deviceId,
            payday: data.payday,
            components: data.components,
        });
        setSalaryModalVisible(false);
    };

    const handleCreateGrant = async (data: any) => {
        const deviceId = await getDeviceId();
        await createRsuGrantWithVestings({
            userId: deviceId,
            ticker: data.ticker,
            totalUnits: data.totalUnits,
            vestings: data.vestings,
        });
        setRsuModalVisible(false);
    };

    const handleUpdateMarketStore = (smci: number, fx: number) => {
        marketStore.update(smci, fx);
    };

    const handleSaveVesting = async (id: string, updates: any) => {
        await updateRsuVesting(id, updates);
    };

    const getRsuStats = () => {
        if (!grant) return null;
        const pendingVestings = vestings.filter(v => v.status === 'PENDING');
        const unvestedUnits = pendingVestings.reduce((s, v) => s + v.units, 0);
        const unvestedValue = Math.round(unvestedUnits * smciPriceUsd * usdTwdRate);
        const vestedUnits = grant.totalUnits - unvestedUnits;
        const progress = Math.round((vestedUnits / grant.totalUnits) * 100);
        return { unvestedUnits, unvestedValue, vestedUnits, progress };
    };

    const rsuStats = getRsuStats();

    const sortedVestings = vestings.slice().sort((a, b) => a.vestDate.localeCompare(b.vestDate));
    const firstPendingIdx = sortedVestings.findIndex(v => v.status === 'PENDING');
    const displayVestings = isVestingsExpanded
        ? sortedVestings
        : (firstPendingIdx !== -1 ? [sortedVestings[firstPendingIdx]] : sortedVestings.slice(0, 1));

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <View style={styles.header}>
                <Text style={styles.title}>收入設定模板</Text>
                <Text style={styles.subtitle}>
                    在此設定薪資與 RSU，系統將於發放日自動編列為預算收入。
                </Text>
            </View>

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                }
            >
                {/* ── Salary Section ── */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>薪資設定 (Salary)</Text>
                    <TouchableOpacity onPress={() => setSalaryModalVisible(true)} style={styles.editBtn}>
                        <Ionicons name={profile ? "settings-outline" : "add-circle-outline"} size={22} color={colors.primary} />
                    </TouchableOpacity>
                </View>

                {!profile ? (
                    <Card style={styles.emptyCard}>
                        <Text style={styles.emptyText}>尚未設定薪資模板</Text>
                        <TouchableOpacity onPress={() => setSalaryModalVisible(true)}>
                            <Text style={styles.emptyLink}>點此新增</Text>
                        </TouchableOpacity>
                    </Card>
                ) : (
                    <Card style={styles.mainCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
                            <View>
                                <SectionTitle style={{ color: colors.warmNeutral, marginBottom: 0 }}>預估每月實領</SectionTitle>
                                <Text style={{ fontSize: fontSize.xs, color: colors.surfaceAlt, marginTop: 4 }}>
                                    {profile.payday ? `每月 ${profile.payday} 日自動入帳` : '尚未設定自動入帳日'}
                                </Text>
                            </View>
                            <Amount value={profile.netPay} size="3xl" style={{ color: colors.textInverse }} />
                        </View>

                        <View style={styles.cardInner}>
                            {profile.customComponents.map(comp => (
                                <View key={comp.id} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm }}>
                                    <Text style={{ ...styles.infoLabel, flex: 1 }}>
                                        {comp.name}
                                        {comp.isTaxWithheld && <Text style={{ color: colors.danger, fontSize: 10 }}> (預扣所得稅)</Text>}
                                        {comp.isTaxFree && <Text style={{ color: colors.success, fontSize: 10 }}> (免稅)</Text>}
                                    </Text>
                                    <Text style={[{ ...styles.infoValue, color: comp.type === 'expense' ? colors.danger : colors.textPrimary }]}>
                                        {comp.type === 'expense' ? '-' : ''}${comp.amount.toLocaleString()}
                                    </Text>
                                </View>
                            ))}
                        </View>
                        <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)', flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={{ color: colors.surfaceAlt }}>預估年度總淨收入</Text>
                            <Text style={{ color: colors.textInverse, fontWeight: fontWeight.bold }}>${(profile.netPay * 12).toLocaleString()}</Text>
                        </View>
                    </Card>
                )}

                {/* ── RSU Section ── */}
                <View style={[styles.sectionHeader, { marginTop: spacing.lg }]}>
                    <Text style={styles.sectionTitle}>RSU 授權 (Stock Grants)</Text>
                    <TouchableOpacity onPress={() => setRsuModalVisible(true)} style={styles.editBtn}>
                        <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                    </TouchableOpacity>
                </View>

                {grants.length === 0 ? (
                    <Card style={styles.emptyCard}>
                        <Text style={styles.emptyText}>尚未設定 RSU</Text>
                        <TouchableOpacity onPress={() => setRsuModalVisible(true)}>
                            <Text style={styles.emptyLink}>點此新增</Text>
                        </TouchableOpacity>
                    </Card>
                ) : (
                    grants.map((g) => {
                        const grantVestings = vestings.filter(v => (v as any).grantId === g.id);
                        const pendingVestings = grantVestings.filter(v => v.status === 'PENDING');
                        const unvestedUnits = pendingVestings.reduce((s, v) => s + v.units, 0);
                        const unvestedValue = Math.round(unvestedUnits * smciPriceUsd * usdTwdRate);
                        const vestedUnits = g.totalUnits - unvestedUnits;
                        const progress = Math.round((vestedUnits / g.totalUnits) * 100);

                        const sortedGrantVestings = grantVestings.slice().sort((a, b) => a.vestDate.localeCompare(b.vestDate));
                        const firstPendingIdx = sortedGrantVestings.findIndex(v => v.status === 'PENDING');
                        const displayVestingsList = isVestingsExpanded
                            ? sortedGrantVestings
                            : (firstPendingIdx !== -1 ? [sortedGrantVestings[firstPendingIdx]] : sortedGrantVestings.slice(0, 1));

                        return (
                            <View key={g.id} style={{ marginBottom: spacing.lg }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xs, marginBottom: spacing.xs }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.textPrimary }}>
                                            {g.ticker}
                                        </Text>
                                        <Tag label={`總數: ${g.totalUnits}`} variant="neutral" />
                                    </View>
                                    <TouchableOpacity onPress={() => deleteRsuGrant(g.id)} style={{ padding: 4 }}>
                                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                                    </TouchableOpacity>
                                </View>

                                <Card style={{ backgroundColor: colors.info }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <SectionTitle style={{ color: colors.infoBg, marginBottom: 0 }}>未實現總額</SectionTitle>
                                        <Amount value={unvestedValue} size="2xl" style={{ color: colors.textInverse }} />
                                    </View>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm, alignItems: 'center' }}>
                                        <View>
                                            <Text style={{ color: colors.infoBg, fontSize: fontSize.xs }}>待歸屬: {unvestedUnits} 股</Text>
                                            <Text style={{ color: colors.infoBg, fontSize: fontSize.xs, marginTop: 4 }}>
                                                試算基準: ${smciPriceUsd} USD / 匯率 {usdTwdRate}
                                            </Text>
                                        </View>
                                        <View style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 6 }}>
                                            <TouchableOpacity onPress={() => setMarketModalVisible(true)} style={{ padding: 4 }}>
                                                <Ionicons name="pencil" size={16} color={colors.infoBg} />
                                            </TouchableOpacity>
                                            <View>
                                                <Text style={{ color: colors.infoBg, fontSize: fontSize.xs, textAlign: 'right' }}>進度: {progress}%</Text>
                                            </View>
                                        </View>
                                    </View>
                                </Card>

                                <Card style={{ marginTop: spacing.md }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
                                        <SectionTitle style={{ marginBottom: 0 }}>歸屬時程與明細</SectionTitle>
                                        {grantVestings.length > 1 && (
                                            <TouchableOpacity onPress={() => setIsVestingsExpanded(!isVestingsExpanded)} style={{ padding: 4 }}>
                                                <Text style={{ color: colors.primary, fontSize: fontSize.sm }}>
                                                    {isVestingsExpanded ? '收合明細' : '展開全部'}
                                                </Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>

                                    {displayVestingsList.map((v, i, arr) => (
                                        <TouchableOpacity
                                            key={v.id}
                                            onPress={() => setEditingVesting(v)}
                                        >
                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: spacing.xs, paddingVertical: spacing.xs }}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View>
                                                        <Text style={{ fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textPrimary }}>{v.vestDate}</Text>
                                                        <Text style={{ fontSize: fontSize.xs, color: colors.textSecondary }}>{v.units} 股</Text>
                                                    </View>
                                                    <Ionicons name="pencil" size={14} color={colors.textTertiary} style={{ marginLeft: spacing.sm }} />
                                                </View>
                                                <View style={{ alignItems: 'flex-end' }}>
                                                    {v.status === 'VESTED' ? (
                                                        <Tag label="已行使" variant="success" />
                                                    ) : (
                                                        <Tag label="待定" variant="neutral" />
                                                    )}
                                                </View>
                                            </View>
                                            {i < arr.length - 1 && <Divider />}
                                        </TouchableOpacity>
                                    ))}
                                    {!isVestingsExpanded && grantVestings.length > 1 && (
                                        <Text style={{ textAlign: 'center', color: colors.textTertiary, fontSize: fontSize.xs, marginTop: spacing.sm }}>以及其他 {grantVestings.length - 1} 筆紀錄...</Text>
                                    )}
                                </Card>
                            </View>
                        );
                    })
                )}

                <View style={{ height: spacing.xl * 2 }} />
            </ScrollView>

            <SalaryEditModal
                visible={salaryModalVisible}
                onClose={() => setSalaryModalVisible(false)}
                onSave={handleSaveSalary}
                initialData={profile}
            />

            <RsuSetupModal
                visible={rsuModalVisible}
                onClose={() => setRsuModalVisible(false)}
                onSave={handleCreateGrant}
            />
            <MarketSettingsModal
                visible={marketModalVisible}
                onClose={() => setMarketModalVisible(false)}
                onSave={handleUpdateMarketStore}
                currentSmci={marketStore.smciPriceUsd}
                currentUsdTwd={marketStore.usdTwdRate}
            />

            <VestingEditModal
                visible={!!editingVesting}
                onClose={() => setEditingVesting(null)}
                vesting={editingVesting}
                onSave={handleSaveVesting}
            />
        </View>
    );
});

const enhance = withObservables([], ({ database }: { database: any }) => ({
    profiles: database.collections.get('salary_profiles').query().observe(),
    grants: database.collections.get('rsu_grants').query().observe(),
    vestings: database.collections.get('rsu_vestings').query().observe(),
}));

const IncomeScreenEnhanced = enhance(IncomeScreenBase as any);

export default function IncomeScreen() {
    const { useDatabase } = require('@nozbe/watermelondb/react');
    const database = useDatabase();
    return <IncomeScreenEnhanced database={database} />;
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.sm },
    title: { fontSize: fontSize['2xl'], fontWeight: fontWeight.bold, color: colors.textPrimary },
    subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 4 },
    scroll: { padding: spacing.lg },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
    sectionTitle: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.textPrimary },
    editBtn: { padding: 4 },
    mainCard: { backgroundColor: colors.primary, paddingVertical: spacing.lg },
    cardInner: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.sm },
    infoLabel: { fontSize: fontSize.sm, color: colors.textSecondary },
    infoValue: { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.textPrimary },
    emptyCard: { alignItems: 'center', paddingVertical: spacing.xl, borderStyle: 'dashed', borderWidth: 1, borderColor: colors.borderLight },
    emptyText: { color: colors.textSecondary, fontSize: fontSize.sm, marginBottom: spacing.xs },
    emptyLink: { color: colors.primary, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
});
