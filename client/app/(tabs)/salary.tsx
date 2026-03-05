import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { withObservables } from '@nozbe/watermelondb/react';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../../src/theme';
import { Card, SectionTitle, Amount, InfoRow, Divider } from '../../src/components/ui';
import { SalaryProfile } from '../../src/db/models';
import { SalaryEditModal } from '../../src/components/SalaryEditModal';
import { upsertSalaryProfile } from '../../src/db/writes';
import { Ionicons } from '@expo/vector-icons';
import { syncWithServer } from '../../src/db/syncService';

interface EnhancedProps {
    profiles: SalaryProfile[];
}

function SalaryScreenBase({ profiles }: EnhancedProps) {
    const [modalVisible, setModalVisible] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const profile = profiles[0];

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await syncWithServer();
        } finally {
            setRefreshing(false);
        }
    };

    const handleSave = async (data: any) => {
        if (!profile) return;
        await upsertSalaryProfile({
            id: profile.id,
            userId: (profile as any).userId,
            grossPay: data.grossPay,
            foodAllowance: data.foodAllowance,
            laborIns: data.laborIns,
            healthIns: data.healthIns,
            welfare: data.welfare,
            withholdingTax: data.withholdingTax,
        });
        setModalVisible(false);
    };

    if (!profile) {
        return (
            <View style={styles.root}>
                <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
                <View style={styles.header}>
                    <Text style={styles.title}>薪資明細</Text>
                </View>
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={styles.emptyText}>尚無薪資資料。請點擊同步拉取。</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <View style={styles.header}>
                <View style={styles.headerRow}>
                    <Text style={styles.title}>薪資明細</Text>
                    <TouchableOpacity
                        style={styles.editBtn}
                        onPress={() => setModalVisible(true)}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="settings-outline" size={24} color={colors.textSecondary} />
                    </TouchableOpacity>
                </View>
                <Text style={styles.subtitle}>每月 5 日發薪 (估算)</Text>
            </View>

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                }
            >
                {/* Main Card */}
                <Card style={styles.mainCard}>
                    <SectionTitle style={{ color: colors.warmNeutral }}>本月預估實領 (Net Pay)</SectionTitle>
                    <Amount value={profile.netPay} size="4xl" style={{ color: colors.textInverse }} />
                </Card>

                {/* Breakdown */}
                <Card>
                    <SectionTitle>薪資組成</SectionTitle>
                    <InfoRow label="每月本薪 (Gross)" value={`$${profile.grossPay.toLocaleString()}`} />
                    <InfoRow label="伙食津貼" value={`$${profile.foodAllowance.toLocaleString()}`} />
                    <Divider style={{ marginVertical: spacing.sm }} />
                    <InfoRow
                        label="勞保費"
                        value={`-$${profile.laborIns.toLocaleString()}`}
                        valueStyle={{ color: colors.danger }}
                    />
                    <InfoRow
                        label="健保費"
                        value={`-$${profile.healthIns.toLocaleString()}`}
                        valueStyle={{ color: colors.danger }}
                    />
                    <InfoRow
                        label="職工福利金"
                        value={`-$${profile.welfare.toLocaleString()}`}
                        valueStyle={{ color: colors.danger }}
                    />
                    <InfoRow
                        label="預扣所得稅"
                        value={`-$${profile.withholdingTax.toLocaleString()}`}
                        valueStyle={{ color: colors.danger }}
                    />
                </Card>

                {/* Annual Estimate */}
                <Card style={{ backgroundColor: colors.surfaceAlt }}>
                    <SectionTitle>年度概算 (12個月)</SectionTitle>
                    <InfoRow label="年度總收" value={`$${(profile.grossPay * 12).toLocaleString()}`} />
                    <InfoRow label="稅前年度收益" value={`$${((profile.grossPay + profile.foodAllowance) * 12).toLocaleString()}`} />
                </Card>

                <View style={{ height: spacing.xl }} />
            </ScrollView>

            <SalaryEditModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onSave={handleSave}
                initialData={profile}
            />
        </View>
    );
}

const enhance = withObservables([], ({ database }: { database: any }) => ({
    profiles: database.collections.get('salary_profiles').query().observe(),
}));

const SalaryScreenEnhanced = enhance(SalaryScreenBase);

export default function SalaryScreen() {
    const { useDatabase } = require('@nozbe/watermelondb/react');
    const database = useDatabase();
    return <SalaryScreenEnhanced database={database} />;
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.sm },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    editBtn: { padding: 4 },
    title: { fontSize: fontSize['2xl'], fontWeight: fontWeight.bold, color: colors.textPrimary },
    subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 4 },
    scroll: { padding: spacing.lg, gap: spacing.md },
    mainCard: { backgroundColor: colors.primary, paddingVertical: spacing.lg },
    emptyText: { color: colors.textSecondary, textAlign: 'center' },
});
