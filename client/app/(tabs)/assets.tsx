import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { withObservables, useDatabase } from '@nozbe/watermelondb/react';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../../src/theme';
import { Card, SectionTitle, Amount, InfoRow, Divider, Tag } from '../../src/components/ui';
import { Asset } from '../../src/db/models';
import { upsertAsset, deleteAsset } from '../../src/db/writes';
import { getDeviceId } from '../../src/utils/deviceId';
import { AssetEditModal } from '../../src/components/AssetEditModal';
import { Ionicons } from '@expo/vector-icons';

interface AssetsScreenProps {
    assets: Asset[];
}

function AssetsScreen({ assets }: AssetsScreenProps) {
    const [modalVisible, setModalVisible] = useState(false);
    const [editingAsset, setEditingAsset] = useState<Asset | null>(null);

    const handleSave = async (data: any) => {
        const deviceId = await getDeviceId();
        await upsertAsset({
            ...data,
            userId: deviceId,
        });
        setModalVisible(false);
    };

    const handleDelete = (id: string) => {
        Alert.alert('刪除資產', '確定要刪除這筆資產紀錄嗎？', [
            { text: '取消', style: 'cancel' },
            { text: '刪除', onPress: () => deleteAsset(id), style: 'destructive' }
        ]);
    };

    const liquidAssets = assets.filter(a => a.category === 'liquid');
    const investmentAssets = assets.filter(a => a.category === 'investment');
    const fixedAssets = assets.filter(a => a.category === 'fixed');

    const totalLiquid = liquidAssets.reduce((s, a) => s + a.amount, 0);
    const totalInvestment = investmentAssets.reduce((s, a) => s + a.amount, 0);
    const totalFixed = fixedAssets.reduce((s, a) => s + a.amount, 0);
    const netWorth = totalLiquid + totalInvestment + totalFixed;

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <View style={styles.header}>
                <View>
                    <Text style={styles.title}>資產看板</Text>
                    <Text style={styles.subtitle}>掌握您的淨資產與資金分配。</Text>
                </View>
                <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => {
                        setEditingAsset(null);
                        setModalVisible(true);
                    }}
                >
                    <Ionicons name="add-circle" size={32} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                {/* ── 淨資產總計 ── */}
                <Card style={styles.heroCard}>
                    <SectionTitle style={{ color: colors.primaryDark }}>淨資產總計 (TWD)</SectionTitle>
                    <Amount value={netWorth} size="3xl" />
                    <View style={styles.heroGrid}>
                        <View style={styles.heroStat}>
                            <Text style={styles.statLabel}>流動</Text>
                            <Text style={styles.statValue}>${totalLiquid.toLocaleString()}</Text>
                        </View>
                        <View style={styles.heroStat}>
                            <Text style={styles.statLabel}>投資</Text>
                            <Text style={styles.statValue}>${totalInvestment.toLocaleString()}</Text>
                        </View>
                        <View style={styles.heroStat}>
                            <Text style={styles.statLabel}>固定</Text>
                            <Text style={styles.statValue}>${totalFixed.toLocaleString()}</Text>
                        </View>
                    </View>
                </Card>

                {/* ── 流動資產 ── */}
                <AssetSection
                    title="流動資產 (Liquid)"
                    data={liquidAssets}
                    onEdit={(a: Asset) => { setEditingAsset(a); setModalVisible(true); }}
                    onDelete={handleDelete}
                    accentColor={colors.success}
                />

                {/* ── 投資資產 ── */}
                <AssetSection
                    title="投資資產 (Investment)"
                    data={investmentAssets}
                    onEdit={(a: Asset) => { setEditingAsset(a); setModalVisible(true); }}
                    onDelete={handleDelete}
                    accentColor={colors.primary}
                />

                {/* ── 固定資產 ── */}
                <AssetSection
                    title="固定資產 (Fixed)"
                    data={fixedAssets}
                    onEdit={(a: Asset) => { setEditingAsset(a); setModalVisible(true); }}
                    onDelete={handleDelete}
                    accentColor={colors.accent}
                />

                <View style={{ height: spacing.xl * 2 }} />
            </ScrollView>

            <AssetEditModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onSave={handleSave}
                initialData={editingAsset}
            />
        </View>
    );
}

function AssetSection({ title, data, onEdit, onDelete, accentColor }: any) {
    if (data.length === 0) return null;
    return (
        <Card style={{ marginTop: spacing.md }}>
            <SectionTitle>{title}</SectionTitle>
            {data.map((item: any, i: number) => (
                <View key={item.id}>
                    <TouchableOpacity
                        style={styles.assetRow}
                        onPress={() => onEdit(item)}
                    >
                        <View style={{ flex: 1 }}>
                            <Text style={styles.assetName}>{item.name}</Text>
                            <Text style={[styles.assetAmount, { color: accentColor }]}>NT$ {item.amount.toLocaleString()}</Text>
                        </View>
                        <TouchableOpacity style={styles.deleteBtn} onPress={() => onDelete(item.id)}>
                            <Ionicons name="trash-outline" size={18} color={colors.textTertiary} />
                        </TouchableOpacity>
                    </TouchableOpacity>
                    {i < data.length - 1 && <Divider />}
                </View>
            ))}
        </Card>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    title: { fontSize: 28, fontWeight: fontWeight.bold, color: colors.textPrimary },
    subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 4 },
    addBtn: { padding: 4 },
    scroll: { paddingHorizontal: spacing.lg },
    heroCard: { backgroundColor: colors.primaryLight, padding: spacing.xl },
    heroGrid: { flexDirection: 'row', marginTop: spacing.xl, gap: spacing.md },
    heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.4)', padding: spacing.sm, borderRadius: radius.md },
    statLabel: { fontSize: fontSize.xs, color: colors.primaryDark, marginBottom: 2 },
    statValue: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.textPrimary },
    assetRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md },
    assetName: { fontSize: fontSize.base, fontWeight: fontWeight.medium, color: colors.textPrimary },
    assetAmount: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, marginTop: 2 },
    deleteBtn: { padding: 8 },
});

const enhance = withObservables([], ({ database }: any) => ({
    assets: database.collections.get('assets').query().observe(),
}));

const AssetsEnhanced = enhance(AssetsScreen as any);

export default function AssetsTab() {
    const database = useDatabase();
    return <AssetsEnhanced database={database} />;
}
