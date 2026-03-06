import React, { useState } from 'react';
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
import { BudgetGroup } from '../db/models';

interface AddEntryModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (category: string, amount: number, isIncome: boolean, taxWithheld?: number, groupId?: string, existingId?: string) => void;
    groups?: BudgetGroup[];
    initialData?: any;
}

export function AddEntryModal({ visible, onClose, onSave, groups = [], initialData }: AddEntryModalProps) {
    const [isIncome, setIsIncome] = useState(false);
    const [category, setCategory] = useState('');
    const [amount, setAmount] = useState('');
    const [taxWithheld, setTaxWithheld] = useState('');
    const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>(undefined);

    React.useEffect(() => {
        if (initialData) {
            setCategory(initialData.categoryId);
            setAmount(Math.abs(initialData.amount).toString());
            setIsIncome(initialData.amount > 0);
            setSelectedGroupId(initialData.groupId || undefined);
        } else {
            setCategory('');
            setAmount('');
            setTaxWithheld('');
            setIsIncome(false);
            setSelectedGroupId(undefined);
        }
    }, [initialData, visible]);

    const handleSave = () => {
        if (!category || !amount) return;
        onSave(
            category,
            parseFloat(amount),
            isIncome,
            taxWithheld ? parseFloat(taxWithheld) : undefined,
            selectedGroupId,
            initialData?.id
        );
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
                style={{ flex: 1 }}
            >
                <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                    <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()} style={styles.container}>
                        <View style={styles.content}>
                            <Text style={styles.title}>{isIncome ? '新增單筆收入' : '新增支出明細'}</Text>

                            <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }}>
                                <View style={styles.typeToggle}>
                                    <TouchableOpacity
                                        style={[styles.typeBtn, !isIncome && styles.typeBtnActiveExpense]}
                                        onPress={() => setIsIncome(false)}
                                    >
                                        <Text style={[styles.typeBtnText, !isIncome && styles.typeBtnTextActive]}>支出</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.typeBtn, isIncome && styles.typeBtnActiveIncome]}
                                        onPress={() => setIsIncome(true)}
                                    >
                                        <Text style={[styles.typeBtnText, isIncome && styles.typeBtnTextActive]}>收入</Text>
                                    </TouchableOpacity>
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>項目名稱</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder={isIncome ? "例如：年終獎金、發票中獎..." : "例如：房租、晚餐..."}
                                        value={category}
                                        onChangeText={setCategory}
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

                                {isIncome && (
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.label}>預扣所得稅 (選填)</Text>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="0"
                                            value={taxWithheld}
                                            onChangeText={setTaxWithheld}
                                            keyboardType="numeric"
                                        />
                                    </View>
                                )}

                                {groups.length > 0 && (
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.label}>所屬群組 (可選)</Text>
                                        <View style={styles.groupGrid}>
                                            <TouchableOpacity
                                                style={[
                                                    styles.groupBtn,
                                                    !selectedGroupId && styles.groupBtnActive,
                                                ]}
                                                onPress={() => setSelectedGroupId(undefined)}
                                            >
                                                <Text style={[
                                                    styles.groupBtnText,
                                                    !selectedGroupId && styles.groupBtnTextActive,
                                                ]}>
                                                    其他
                                                </Text>
                                            </TouchableOpacity>
                                            {groups.map(g => (
                                                <TouchableOpacity
                                                    key={g.id}
                                                    style={[
                                                        styles.groupBtn,
                                                        selectedGroupId === g.id && styles.groupBtnActive,
                                                        selectedGroupId === g.id && { borderColor: g.color || colors.primary },
                                                    ]}
                                                    onPress={() => setSelectedGroupId(g.id)}
                                                >
                                                    <View style={[styles.groupDot, { backgroundColor: g.color || colors.primary }]} />
                                                    <Text style={[
                                                        styles.groupBtnText,
                                                        selectedGroupId === g.id && styles.groupBtnTextActive,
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
                                    style={[styles.saveBtn, (!category || !amount) && styles.disabledBtn]}
                                    onPress={handleSave}
                                    disabled={!category || !amount}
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
        maxHeight: '90%',
        flexShrink: 1,
    },
    content: {
        backgroundColor: colors.background,
        borderRadius: radius.xl,
        padding: spacing.lg,
        maxHeight: '100%',
        flexShrink: 1,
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
    groupGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
    },
    groupBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    groupBtnActive: {
        backgroundColor: colors.primaryLight,
        borderColor: colors.primary,
    },
    groupBtnText: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    groupBtnTextActive: {
        color: colors.primaryDark,
        fontWeight: fontWeight.semibold,
    },
    groupDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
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
    typeToggle: {
        flexDirection: 'row',
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.lg,
        padding: 4,
        marginBottom: spacing.lg,
    },
    typeBtn: {
        flex: 1,
        paddingVertical: spacing.sm,
        alignItems: 'center',
        borderRadius: radius.md,
    },
    typeBtnActiveExpense: {
        backgroundColor: colors.danger,
    },
    typeBtnActiveIncome: {
        backgroundColor: colors.success,
    },
    typeBtnText: {
        fontSize: fontSize.base,
        color: colors.textSecondary,
        fontWeight: fontWeight.semibold,
    },
    typeBtnTextActive: {
        color: colors.textInverse,
    },
});
