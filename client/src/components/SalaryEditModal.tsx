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
    ScrollView,
    TouchableWithoutFeedback,
    Keyboard
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../theme';
import { SalaryProfile, SalaryComponent } from '../db/models';

interface SalaryEditModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (data: { payday?: number; components: SalaryComponent[] }) => void;
    initialData?: SalaryProfile;
}

const generateId = () => Math.random().toString(36).substr(2, 9);

export function SalaryEditModal({ visible, onClose, onSave, initialData }: SalaryEditModalProps) {
    const [payday, setPayday] = useState('');
    const [components, setComponents] = useState<SalaryComponent[]>([]);

    useEffect(() => {
        if (initialData) {
            setPayday(initialData.payday ? initialData.payday.toString() : '');

            // If they have the new components array, use that
            const existingComps = initialData.customComponents;
            if (existingComps.length > 0) {
                setComponents(existingComps);
            } else {
                // Otherwise, migrate old data to the new array structure for the UI
                const migrated: SalaryComponent[] = [];
                if (initialData.grossPay > 0) migrated.push({ id: generateId(), name: '本薪', amount: initialData.grossPay, type: 'income' });
                if (initialData.foodAllowance > 0) migrated.push({ id: generateId(), name: '伙食津貼', amount: initialData.foodAllowance, type: 'income' });
                if (initialData.laborIns > 0) migrated.push({ id: generateId(), name: '勞保', amount: initialData.laborIns, type: 'expense' });
                if (initialData.healthIns > 0) migrated.push({ id: generateId(), name: '健保', amount: initialData.healthIns, type: 'expense' });
                if (initialData.welfare > 0) migrated.push({ id: generateId(), name: '福利金', amount: initialData.welfare, type: 'expense' });
                if (initialData.withholdingTax > 0) migrated.push({ id: generateId(), name: '預扣所得稅', amount: initialData.withholdingTax, type: 'expense' });
                setComponents(migrated);
            }
        } else if (visible) {
            setPayday('');
            setComponents([
                { id: generateId(), name: '本薪', amount: 93857, type: 'income' },
                { id: generateId(), name: '伙食津貼', amount: 3000, type: 'income', isTaxFree: true },
                { id: generateId(), name: '福利金', amount: 484, type: 'expense' },
                { id: generateId(), name: '勞保費', amount: 1145, type: 'expense' },
                { id: generateId(), name: '健保費', amount: 3136, type: 'expense' },
                { id: generateId(), name: '預扣所得稅', amount: 4693, type: 'expense', isTaxWithheld: true }
            ]);
        }
    }, [initialData, visible]);

    const handleSave = () => {
        const pd = parseInt(payday, 10);
        onSave({
            payday: isNaN(pd) ? undefined : pd,
            components: components.filter(c => c.name.trim() !== '' && c.amount > 0),
        });
        onClose();
    };

    const addComponent = (type: 'income' | 'expense') => {
        setComponents([...components, { id: generateId(), name: '', amount: 0, type }]);
    };

    const updateComponent = (id: string, field: keyof SalaryComponent, value: any) => {
        setComponents(components.map(c => c.id === id ? { ...c, [field]: value } : c));
    };

    const removeComponent = (id: string) => {
        setComponents(components.filter(c => c.id !== id));
    };

    const isCreate = !initialData;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1, justifyContent: 'flex-end' }}
            >
                <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                    <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()} style={styles.container}>
                        <View style={styles.content}>
                            <Text style={styles.title}>{isCreate ? '新增薪資設定' : '修改薪資資訊'}</Text>

                            <ScrollView showsVerticalScrollIndicator={false}>
                                {/* Payday Setting */}
                                <View style={[styles.card, { backgroundColor: colors.surfaceAlt }]}>
                                    <Text style={styles.cardTitle}>自動入帳設定</Text>
                                    <Text style={styles.cardDesc}>
                                        設定發放日期 (1-31)，系統將於每月該日期自動將以下項目編列至結餘紀錄中。
                                    </Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm }}>
                                        <Text style={styles.label}>每月幾號：</Text>
                                        <TextInput
                                            style={styles.paydayInput}
                                            value={payday}
                                            onChangeText={setPayday}
                                            keyboardType="numeric"
                                            placeholder="例如：5"
                                            maxLength={2}
                                        />
                                        <Text style={styles.label}>號</Text>
                                    </View>
                                </View>

                                {/* Components List */}
                                <View style={styles.card}>
                                    <Text style={styles.cardTitle}>薪資明細項目</Text>

                                    {components.map((comp, index) => (
                                        <View key={comp.id} style={styles.compRow}>
                                            <TouchableOpacity
                                                style={[styles.typeBtn, comp.type === 'income' ? styles.typeIncome : styles.typeExpense]}
                                                onPress={() => updateComponent(comp.id, 'type', comp.type === 'income' ? 'expense' : 'income')}
                                            >
                                                <Text style={[styles.typeText, comp.type === 'income' ? styles.typeTextIncome : styles.typeTextExpense]}>
                                                    {comp.type === 'income' ? '收入' : '扣款'}
                                                </Text>
                                            </TouchableOpacity>

                                            <View style={{ flex: 1 }}>
                                                <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: 4 }}>
                                                    <TextInput
                                                        style={[styles.input, { flex: 1.5 }]}
                                                        value={comp.name}
                                                        onChangeText={(txt) => updateComponent(comp.id, 'name', txt)}
                                                        placeholder="項目名稱 (例如: 本薪)"
                                                    />

                                                    <TextInput
                                                        style={[styles.input, { flex: 1 }]}
                                                        value={comp.amount ? comp.amount.toString() : ''}
                                                        onChangeText={(txt) => updateComponent(comp.id, 'amount', parseInt(txt) || 0)}
                                                        keyboardType="numeric"
                                                        placeholder="金額"
                                                    />

                                                    <TouchableOpacity onPress={() => removeComponent(comp.id)} style={styles.removeBtn}>
                                                        <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
                                                    </TouchableOpacity>
                                                </View>

                                                {/* Tax Toggles */}
                                                <View style={styles.taxToggleRow}>
                                                    {comp.type === 'income' ? (
                                                        <TouchableOpacity
                                                            style={[styles.taxBtn, comp.isTaxFree && styles.taxBtnActive]}
                                                            onPress={() => updateComponent(comp.id, 'isTaxFree', !comp.isTaxFree)}
                                                        >
                                                            <Ionicons name={comp.isTaxFree ? "checkbox" : "square-outline"} size={14} color={comp.isTaxFree ? colors.success : colors.textTertiary} />
                                                            <Text style={[styles.taxBtnText, comp.isTaxFree && { color: colors.success }]}>免稅收入</Text>
                                                        </TouchableOpacity>
                                                    ) : (
                                                        <TouchableOpacity
                                                            style={[styles.taxBtn, comp.isTaxWithheld && styles.taxBtnActive]}
                                                            onPress={() => updateComponent(comp.id, 'isTaxWithheld', !comp.isTaxWithheld)}
                                                        >
                                                            <Ionicons name={comp.isTaxWithheld ? "checkbox" : "square-outline"} size={14} color={comp.isTaxWithheld ? colors.danger : colors.textTertiary} />
                                                            <Text style={[styles.taxBtnText, comp.isTaxWithheld && { color: colors.danger }]}>這是預扣所得稅</Text>
                                                        </TouchableOpacity>
                                                    )}
                                                </View>
                                            </View>
                                        </View>
                                    ))}

                                    <View style={styles.addBtnRow}>
                                        <TouchableOpacity style={styles.addBtn} onPress={() => addComponent('income')}>
                                            <Ionicons name="add" size={16} color={colors.success} />
                                            <Text style={[styles.addBtnText, { color: colors.success }]}>新增收入</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.addBtn} onPress={() => addComponent('expense')}>
                                            <Ionicons name="remove" size={16} color={colors.danger} />
                                            <Text style={[styles.addBtnText, { color: colors.danger }]}>新增扣款</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <View style={styles.actions}>
                                    <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                        <Text style={styles.cancelText}>取消</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                                        <Text style={styles.saveText}>儲存變更</Text>
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </KeyboardAvoidingView>
        </Modal >
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    container: {
        width: '100%',
        maxHeight: '100%',
    },
    content: {
        backgroundColor: colors.background,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
        padding: spacing.lg,
        paddingBottom: spacing.xl * 2,
        ...shadows.lg,
    },
    title: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        marginBottom: spacing.lg,
        textAlign: 'center',
    },
    card: {
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderLight,
        marginBottom: spacing.md,
    },
    cardTitle: {
        fontSize: fontSize.base,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    cardDesc: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        marginBottom: spacing.sm,
    },
    label: {
        fontSize: fontSize.sm,
        color: colors.textPrimary,
    },
    paydayInput: {
        backgroundColor: colors.background,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderLight,
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm,
        fontSize: fontSize.base,
        width: 80,
        textAlign: 'center',
    },
    compRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.xs,
        marginBottom: spacing.md,
        paddingBottom: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    taxToggleRow: {
        flexDirection: 'row',
        paddingLeft: 4,
    },
    taxBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingVertical: 2,
        paddingHorizontal: 6,
        borderRadius: radius.sm,
    },
    taxBtnActive: {
        backgroundColor: colors.surface,
    },
    taxBtnText: {
        fontSize: 11,
        color: colors.textTertiary,
    },
    typeBtn: {
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: radius.md,
        borderWidth: 1,
    },
    typeIncome: {
        backgroundColor: colors.successBg,
        borderColor: colors.success,
    },
    typeExpense: {
        backgroundColor: colors.dangerBg,
        borderColor: colors.danger,
    },
    typeText: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
    },
    typeTextIncome: { color: colors.success },
    typeTextExpense: { color: colors.danger },
    input: {
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.md,
        padding: spacing.xs,
        paddingHorizontal: spacing.sm,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    removeBtn: {
        padding: 4,
    },
    addBtnRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xs,
    },
    addBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: colors.borderLight,
        backgroundColor: colors.surfaceAlt,
        gap: 4,
    },
    addBtnText: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.semibold,
    },
    actions: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.md,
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
});
