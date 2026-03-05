import React, { useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { useDatabase, withObservables } from '@nozbe/watermelondb/react';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../src/theme';
import { Card, SectionTitle, Divider, Amount, Tag } from '../src/components/ui';
import { RecurringRule } from '../src/db/models';
import { BudgetRuleModal } from '../src/components/BudgetRuleModal';
import { syncWithServer } from '../src/db/syncService';

interface BudgetRulesProps {
    rules: RecurringRule[];
}

function BudgetRulesBase({ rules }: BudgetRulesProps) {
    const router = useRouter();
    const database = useDatabase();
    const [modalVisible, setModalVisible] = useState(false);
    const [editingRule, setEditingRule] = useState<RecurringRule | undefined>();

    const handleAdd = () => {
        setEditingRule(undefined);
        setModalVisible(true);
    };

    const handleEdit = (rule: RecurringRule) => {
        setEditingRule(rule);
        setModalVisible(true);
    };

    const handleSaveRule = async (data: any) => {
        try {
            await database.write(async () => {
                if (editingRule) {
                    await editingRule.update((record) => {
                        record.categoryId = data.categoryId;
                        record.amount = data.amount;
                        record.pattern = data.pattern;
                        record.durationEndDate = data.durationEndDate;
                    });
                } else {
                    await database.get<RecurringRule>('recurring_rules').create((record) => {
                        record.userId = 'user_1'; // Mock user
                        record.categoryId = data.categoryId;
                        record.amount = data.amount;
                        record.pattern = data.pattern;
                        record.durationEndDate = data.durationEndDate;
                    });
                }
            });
            // Trigger sync
            syncWithServer();
        } catch (e) {
            console.error('Failed to save rule:', e);
            Alert.alert('錯誤', '無法儲存週期規則');
        }
    };

    const handleDelete = (rule: RecurringRule) => {
        Alert.alert(
            '確認刪除',
            `確定要刪除「${rule.categoryId}」的週期規則嗎？`,
            [
                { text: '取消', style: 'cancel' },
                {
                    text: '刪除',
                    style: 'destructive',
                    onPress: async () => {
                        await database.write(async () => {
                            await rule.markAsDeleted();
                        });
                        syncWithServer();
                    }
                }
            ]
        );
    };

    const formatPattern = (pattern: string) => {
        if (pattern === 'monthly') return '每月';
        if (pattern === 'bi-monthly:odd') return '每雙月 (單月)';
        if (pattern === 'bi-monthly:even') return '每雙月 (雙月)';
        if (pattern.startsWith('yearly:')) {
            const m = pattern.split(':')[1];
            return `每年 ${parseInt(m)} 月`;
        }
        return pattern;
    };

    return (
        <View style={styles.root}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Text style={styles.backText}>← 返回</Text>
                </TouchableOpacity>
                <Text style={styles.title}>週期預算管理</Text>
                <View style={{ width: 60 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scroll}>
                <Text style={styles.description}>
                    設定週期性支出，系統將自動產生未來 60 個月的預算規劃。
                </Text>

                {rules.length > 0 ? (
                    rules.map((rule) => (
                        <Card key={rule.id} style={styles.ruleCard}>
                            <TouchableOpacity onPress={() => handleEdit(rule)}>
                                <View style={styles.ruleHeader}>
                                    <View>
                                        <Text style={styles.categoryName}>{rule.categoryId}</Text>
                                        <Text style={styles.patternLabel}>{formatPattern(rule.pattern)}</Text>
                                    </View>
                                    <Amount value={rule.amount} size="lg" variant={rule.amount < 0 ? 'negative' : 'positive'} />
                                </View>

                                <Divider style={{ marginVertical: spacing.sm }} />

                                <View style={styles.ruleFooter}>
                                    <Text style={styles.endDate}>截止至: {rule.durationEndDate}</Text>
                                    <TouchableOpacity onPress={() => handleDelete(rule)}>
                                        <Text style={styles.deleteText}>刪除</Text>
                                    </TouchableOpacity>
                                </View>
                            </TouchableOpacity>
                        </Card>
                    ))
                ) : (
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyText}>尚無週期規則</Text>
                    </View>
                )}
            </ScrollView>

            <TouchableOpacity style={styles.fab} onPress={handleAdd}>
                <Text style={styles.fabText}>+</Text>
            </TouchableOpacity>

            <BudgetRuleModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onSave={handleSaveRule}
                initialRule={editingRule}
            />
        </View>
    );
}

const enhance = withObservables([], ({ database }: { database: any }) => ({
    rules: database.collections.get('recurring_rules').query().observe(),
}));

export default enhance(BudgetRulesBase as any);

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: spacing.xl,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
    },
    backBtn: { width: 60 },
    backText: { color: colors.primary, fontWeight: fontWeight.semibold },
    title: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, color: colors.textPrimary },
    scroll: { padding: spacing.lg, gap: spacing.md },
    description: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginBottom: spacing.sm,
        lineHeight: 20,
    },
    ruleCard: {
        padding: spacing.md,
    },
    ruleHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    categoryName: {
        fontSize: fontSize.base,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
    },
    patternLabel: {
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        marginTop: 2,
    },
    ruleFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    endDate: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    deleteText: {
        fontSize: fontSize.xs,
        color: colors.danger,
        fontWeight: fontWeight.semibold,
    },
    emptyContainer: {
        padding: spacing.xl,
        alignItems: 'center',
    },
    emptyText: {
        color: colors.textSecondary,
    },
    fab: {
        position: 'absolute',
        right: spacing.lg,
        bottom: spacing.xl,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        ...shadows.lg,
    },
    fabText: {
        fontSize: 32,
        color: colors.textInverse,
        marginTop: -4,
    },
});
