import React, { useState, useEffect } from 'react';
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    TouchableWithoutFeedback,
    Keyboard,
    ScrollView
} from 'react-native';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../theme';
import { RecurringRule, BudgetGroup } from '../db/models';
import { Divider } from './ui';

interface BudgetRuleModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (ruleData: {
        categoryId: string;
        amount: number;
        pattern: string;
        durationEndDate: string;
        groupId?: string;
    }) => void;
    initialRule?: RecurringRule;
    groups?: BudgetGroup[];
}

const PATTERNS = [
    { label: '每月 (Monthly)', value: 'monthly' },
    { label: '雙月 (單月 - Jan, Mar...)', value: 'bi-monthly:odd' },
    { label: '雙月 (雙月 - Feb, Apr...)', value: 'bi-monthly:even' },
    { label: '每年 (Yearly)', value: 'yearly' },
];

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
    label: `${i + 1}月`,
    value: (i + 1).toString().padStart(2, '0'),
}));

export function BudgetRuleModal({ visible, onClose, onSave, initialRule, groups = [] }: BudgetRuleModalProps) {
    const [categoryId, setCategoryId] = useState('');
    const [amount, setAmount] = useState('');
    const [patternBase, setPatternBase] = useState('monthly');
    const [yearlyMonth, setYearlyMonth] = useState('01');
    const [durationEndDate, setDurationEndDate] = useState('2030-12-31');
    const [groupId, setGroupId] = useState<string | undefined>();

    useEffect(() => {
        if (initialRule) {
            setCategoryId(initialRule.categoryId);
            setAmount(Math.abs(initialRule.amount).toString());
            const [pBase, pValue] = initialRule.pattern.split(':');
            setPatternBase(pBase);
            if (pBase === 'yearly' && pValue) {
                setYearlyMonth(pValue);
            }
            setDurationEndDate(initialRule.durationEndDate);
            setGroupId(initialRule.groupId);
        } else {
            setCategoryId('');
            setAmount('');
            setPatternBase('monthly');
            setYearlyMonth('01');
            setDurationEndDate('2030-12-31');
            setGroupId(undefined);
        }
    }, [initialRule, visible]);

    const handleSave = () => {
        if (!categoryId || !amount) return;

        let pattern = patternBase;
        if (patternBase === 'yearly') {
            pattern = `yearly:${yearlyMonth}`;
        }

        // UX improvement: Always treat as expense (negative) and handle absolute input
        const numericAmount = -Math.abs(parseFloat(amount.replace(/[^0-9.]/g, '')) || 0);

        onSave({
            categoryId,
            amount: numericAmount,
            pattern,
            durationEndDate,
            groupId,
        });
        onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1, justifyContent: 'center' }}
            >
                <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                    <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()} style={styles.container}>
                        <View style={styles.content}>
                            <Text style={styles.title}>{initialRule ? '編輯週期預算' : '新增週期預算'}</Text>

                            <ScrollView showsVerticalScrollIndicator={false}>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>項目名稱</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="例如：房租、保險..."
                                        value={categoryId}
                                        onChangeText={setCategoryId}
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>金額 (TWD)</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="0"
                                        value={amount}
                                        onChangeText={setAmount}
                                        keyboardType="numeric"
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>週期模式</Text>
                                    <View style={styles.patternGrid}>
                                        {PATTERNS.map((p) => (
                                            <TouchableOpacity
                                                key={p.value}
                                                style={[
                                                    styles.patternBtn,
                                                    (patternBase === p.value || (p.value.startsWith('bi-monthly') && patternBase === 'bi-monthly' && initialRule?.pattern === p.value)) && styles.patternBtnActive
                                                ]}
                                                onPress={() => {
                                                    if (p.value.startsWith('bi-monthly')) {
                                                        setPatternBase(p.value);
                                                    } else {
                                                        setPatternBase(p.value);
                                                    }
                                                }}
                                            >
                                                <Text style={[
                                                    styles.patternText,
                                                    (patternBase === p.value || (p.value.startsWith('bi-monthly') && patternBase === 'bi-monthly' && initialRule?.pattern === p.value)) && styles.patternTextActive
                                                ]}>
                                                    {p.label}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>

                                {patternBase === 'yearly' && (
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.label}>月份 (每年)</Text>
                                        <View style={styles.monthGrid}>
                                            {MONTHS.map((m) => (
                                                <TouchableOpacity
                                                    key={m.value}
                                                    style={[
                                                        styles.monthBtn,
                                                        yearlyMonth === m.value && styles.monthBtnActive
                                                    ]}
                                                    onPress={() => setYearlyMonth(m.value)}
                                                >
                                                    <Text style={[
                                                        styles.monthText,
                                                        yearlyMonth === m.value && styles.monthTextActive
                                                    ]}>
                                                        {m.label}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    </View>
                                )}

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>終止日期 (YYYY-MM-DD)</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="2030-12-31"
                                        value={durationEndDate}
                                        onChangeText={setDurationEndDate}
                                    />
                                </View>

                                {groups.length > 0 && (
                                    <View style={styles.inputGroup}>
                                        <Divider style={{ marginVertical: spacing.md }} />
                                        <Text style={styles.label}>歸屬群組 (選填)</Text>
                                        <View style={styles.groupGrid}>
                                            {groups.map((g) => (
                                                <TouchableOpacity
                                                    key={g.id}
                                                    style={[
                                                        styles.groupBtn,
                                                        groupId === g.id && { borderColor: g.color || colors.primary, backgroundColor: (g.color || colors.primary) + '15' }
                                                    ]}
                                                    onPress={() => setGroupId(groupId === g.id ? undefined : g.id)}
                                                >
                                                    <View style={[styles.groupDot, { backgroundColor: g.color || colors.primary }]} />
                                                    <Text style={[
                                                        styles.groupText,
                                                        groupId === g.id && { color: g.color || colors.primary, fontWeight: fontWeight.bold }
                                                    ]}>
                                                        {g.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    </View>
                                )}
                            </ScrollView>

                            <View style={styles.actions}>
                                <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                    <Text style={styles.cancelText}>取消</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.saveBtn, (!categoryId || !amount) && styles.disabledBtn]}
                                    onPress={handleSave}
                                    disabled={!categoryId || !amount}
                                >
                                    <Text style={styles.saveText}>儲存</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'center',
        padding: spacing.xl,
    },
    container: {
        width: '100%',
    },
    content: {
        backgroundColor: colors.background,
        borderRadius: radius.xl,
        padding: spacing.lg,
        maxHeight: '100%',
        ...shadows.lg,
    },
    title: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        marginBottom: spacing.lg,
        textAlign: 'center',
    },
    inputGroup: {
        marginBottom: spacing.md,
    },
    label: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginBottom: 6,
        marginLeft: 4,
    },
    input: {
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.lg,
        padding: spacing.md,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    patternGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
    },
    patternBtn: {
        flex: 1,
        minWidth: '45%',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    patternBtnActive: {
        backgroundColor: colors.primaryLight,
        borderColor: colors.primary,
    },
    patternText: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    patternTextActive: {
        color: colors.primaryDark,
        fontWeight: fontWeight.semibold,
    },
    monthGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    monthBtn: {
        width: '22%',
        paddingVertical: 8,
        borderRadius: radius.sm,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
    },
    monthBtnActive: {
        backgroundColor: colors.primary,
    },
    monthText: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    monthTextActive: {
        color: colors.textInverse,
        fontWeight: fontWeight.semibold,
    },
    actions: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.lg,
    },
    cancelBtn: {
        flex: 1,
        padding: spacing.md,
        alignItems: 'center',
        borderRadius: radius.lg,
        backgroundColor: colors.surfaceAlt,
    },
    cancelText: {
        color: colors.textSecondary,
        fontWeight: fontWeight.semibold,
    },
    saveBtn: {
        flex: 2,
        padding: spacing.md,
        alignItems: 'center',
        borderRadius: radius.lg,
        backgroundColor: colors.primary,
    },
    saveText: {
        color: colors.textInverse,
        fontWeight: fontWeight.semibold,
    },
    disabledBtn: {
        opacity: 0.5,
    },
    groupGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginTop: 4,
    },
    groupBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: colors.borderLight,
        gap: 6,
    },
    groupDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    groupText: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
});
