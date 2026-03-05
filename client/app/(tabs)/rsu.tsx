import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, StyleSheet, RefreshControl, TouchableOpacity } from 'react-native';
import { withObservables } from '@nozbe/watermelondb/react';
import { observer } from 'mobx-react-lite';
import { colors, spacing, fontSize, fontWeight } from '../../src/theme';
import { Card, SectionTitle, Amount, Tag, InfoRow, Divider } from '../../src/components/ui';
import { RsuGrant, RsuVesting } from '../../src/db/models';
import { marketStore } from '../../src/db/marketStore';
import { syncWithServer } from '../../src/db/syncService';
import { LineChart } from 'react-native-gifted-charts';
import { Ionicons } from '@expo/vector-icons';

interface EnhancedProps {
    grants: RsuGrant[];
    vestings: RsuVesting[];
}

const RsuScreenBase = observer(({ grants, vestings }: EnhancedProps) => {
    const [refreshing, setRefreshing] = useState(false);
    const [expandedVestId, setExpandedVestId] = useState<string | null>(null);
    const grant = grants[0];
    const { smciPriceUsd, usdTwdRate, smciHistory, usdTwdHistory } = marketStore;

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await syncWithServer();
        } finally {
            setRefreshing(false);
        }
    };

    if (!grant) {
        return (
            <View style={styles.root}>
                <ScrollView
                    contentContainerStyle={{ flex: 1, justifyContent: 'center' }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                    }
                >
                    <Text style={styles.emptyText}>尚無 RSU 資料。請下拉同步拉取。</Text>
                </ScrollView>
            </View>
        );
    }

    // Calculate unvested value based on current rates
    const pendingVestings = vestings.filter(v => v.status === 'PENDING');
    const unvestedUnits = pendingVestings.reduce((s, v) => s + v.units, 0);
    const unvestedValue = Math.round(unvestedUnits * smciPriceUsd * usdTwdRate);

    const vestedUnits = grant.totalUnits - unvestedUnits;
    const progress = Math.round((vestedUnits / grant.totalUnits) * 100);

    // Prepare chart data
    const chartData = smciHistory.map(p => ({
        value: p.value,
        dataPointText: p.date.split('-').slice(1).join('/'),
        label: p.date.split('-').slice(2).join('')
    }));

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <View style={styles.header}>
                <Text style={styles.title}>RSU 股票歸屬</Text>
                <Text style={styles.subtitle}>{grant.ticker}</Text>
            </View>

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                }
            >
                {/* Summary Hero */}
                <Card style={styles.heroCard}>
                    <SectionTitle style={{ color: colors.infoBg }}>未實現價值 (即時估價)</SectionTitle>
                    <Amount value={unvestedValue} size="3xl" style={{ color: colors.textInverse }} />
                    <View style={styles.heroRow}>
                        <View>
                            <Text style={styles.heroSub}>待行使股數</Text>
                            <Text style={styles.heroVal}>{unvestedUnits} 股</Text>
                        </View>
                        <View>
                            <Text style={styles.heroSub}>SMCI 股價</Text>
                            <Text style={styles.heroVal}>${smciPriceUsd.toFixed(2)}</Text>
                        </View>
                        <View>
                            <Text style={styles.heroSub}>今日匯率</Text>
                            <Text style={styles.heroVal}>{usdTwdRate.toFixed(2)}</Text>
                        </View>
                    </View>
                </Card>

                {/* Price History Chart */}
                {smciHistory.length > 0 && (
                    <Card style={{ paddingLeft: 0, paddingRight: spacing.md }}>
                        <SectionTitle style={{ marginLeft: spacing.md }}>SMCI 股價走勢 (30D)</SectionTitle>
                        <LineChart
                            data={chartData}
                            height={120}
                            width={320}
                            spacing={10}
                            color={colors.primary}
                            thickness={2}
                            startFillColor={colors.primaryLight}
                            endFillColor="rgba(255,255,255,0.1)"
                            startOpacity={0.4}
                            endOpacity={0.1}
                            noOfSections={3}
                            yAxisColor={colors.borderLight}
                            xAxisColor={colors.borderLight}
                            yAxisTextStyle={{ fontSize: 10, color: colors.textTertiary }}
                            hideDataPoints
                            isAnimated
                        />
                    </Card>
                )}

                {/* Progress Card */}
                <Card>
                    <SectionTitle>歸屬進度</SectionTitle>
                    <InfoRow label="總授予股數" value={`${grant.totalUnits} 股`} />
                    <InfoRow label="已行使" value={`${vestedUnits} 股`} />
                    <InfoRow label="待行使" value={`${unvestedUnits} 股`} />
                    <View style={styles.progressBg}>
                        <View style={[styles.progressFill, { width: `${progress}%` }]} />
                    </View>
                    <Text style={styles.progressLabel}>{progress}% 已歸屬</Text>
                </Card>

                {/* Vesting Schedule */}
                <Card>
                    <SectionTitle>歸屬時程 (展開可見詳情)</SectionTitle>
                    {vestings.sort((a, b) => a.vestDate.localeCompare(b.vestDate)).map((v, i) => {
                        const isExpanded = expandedVestId === v.id;
                        return (
                            <View key={v.id}>
                                <TouchableOpacity
                                    style={styles.vestRow}
                                    onPress={() => setExpandedVestId(isExpanded ? null : v.id)}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.vestLeft}>
                                        <Text style={styles.vestDate}>{v.vestDate}</Text>
                                        <Text style={styles.vestUnits}>{v.units} 股</Text>
                                    </View>
                                    <View style={styles.vestRight}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                            {v.status === 'VESTED' ? (
                                                <Tag label="已行使" variant="success" />
                                            ) : (
                                                <Tag label="待定" variant="neutral" />
                                            )}
                                            <Ionicons
                                                name={isExpanded ? "chevron-up" : "chevron-down"}
                                                size={16}
                                                color={colors.textTertiary}
                                            />
                                        </View>
                                        <Text style={v.status === 'VESTED' ? styles.vestValue : styles.vestEstimate}>
                                            {v.status === 'VESTED'
                                                ? `≈ ${Math.round(v.units * (v.actualPrice || 0) * (v.actualFxRate || 0)).toLocaleString()} TWD`
                                                : `估 ≈ ${Math.round(v.units * smciPriceUsd * usdTwdRate).toLocaleString()} TWD`
                                            }
                                        </Text>
                                    </View>
                                </TouchableOpacity>

                                {isExpanded && (
                                    <View style={styles.expandedContent}>
                                        <Divider style={{ marginBottom: spacing.sm }} />
                                        <InfoRow
                                            label="每股價格"
                                            value={v.status === 'VESTED' ? `$${v.actualPrice}` : `$${smciPriceUsd} (即時)`}
                                        />
                                        <InfoRow
                                            label="匯率 (USD/TWD)"
                                            value={v.status === 'VESTED' ? v.actualFxRate?.toString() || '-' : usdTwdRate.toString()}
                                        />
                                        <InfoRow
                                            label="計算公式"
                                            value={`${v.units} 股 × Price × FX`}
                                        />
                                    </View>
                                )}

                                {i < vestings.length - 1 && <Divider style={{ marginVertical: spacing.sm }} />}
                            </View>
                        );
                    })}
                </Card>

                <View style={{ height: spacing.xl }} />
            </ScrollView>
        </View>
    );
});

const enhance = withObservables([], ({ database }: { database: any }) => ({
    grants: database.collections.get('rsu_grants').query().observe(),
    vestings: database.collections.get('rsu_vestings').query().observe(),
}));

const RsuScreenEnhanced = enhance(RsuScreenBase as any);

export default function RsuScreen() {
    const { useDatabase } = require('@nozbe/watermelondb/react');
    const database = useDatabase();
    return <RsuScreenEnhanced database={database} />;
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.md },
    title: { fontSize: fontSize['2xl'], fontWeight: fontWeight.bold, color: colors.textPrimary },
    subtitle: { fontSize: fontSize.base, color: colors.textTertiary, marginTop: 2 },
    scroll: { padding: spacing.lg, gap: spacing.md },
    heroCard: { backgroundColor: colors.info },
    heroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
    heroSub: { fontSize: fontSize.xs, color: colors.infoBg, marginBottom: 2 },
    heroVal: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.textInverse },
    progressBg: {
        height: 6,
        backgroundColor: colors.borderLight,
        borderRadius: 3,
        marginTop: spacing.md,
        overflow: 'hidden',
    },
    progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
    progressLabel: { fontSize: fontSize.xs, color: colors.textTertiary, marginTop: 4, textAlign: 'right' },
    vestRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    vestLeft: { gap: 2 },
    vestRight: { alignItems: 'flex-end', gap: 4 },
    vestDate: { fontSize: fontSize.base, fontWeight: fontWeight.medium, color: colors.textPrimary },
    vestUnits: { fontSize: fontSize.sm, color: colors.textSecondary },
    vestActual: { fontSize: fontSize.xs, color: colors.textTertiary },
    vestValue: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.success },
    vestEstimate: { fontSize: fontSize.sm, color: colors.textTertiary },
    expandedContent: {
        paddingTop: spacing.xs,
        paddingBottom: spacing.sm,
        paddingHorizontal: spacing.sm,
    },
    emptyText: { color: colors.textSecondary, textAlign: 'center', marginTop: 100 },
});
