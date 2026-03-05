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
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../theme';
import { SalaryProfile } from '../db/models';

interface SalaryEditModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (data: any) => void;
    initialData?: SalaryProfile;
}

export function SalaryEditModal({ visible, onClose, onSave, initialData }: SalaryEditModalProps) {
    const [grossPay, setGrossPay] = useState('');
    const [foodAllowance, setFoodAllowance] = useState('');
    const [laborIns, setLaborIns] = useState('');
    const [healthIns, setHealthIns] = useState('');
    const [welfare, setWelfare] = useState('');
    const [withholdingTax, setWithholdingTax] = useState('');

    useEffect(() => {
        if (initialData) {
            setGrossPay(initialData.grossPay.toString());
            setFoodAllowance(initialData.foodAllowance.toString());
            setLaborIns(initialData.laborIns.toString());
            setHealthIns(initialData.healthIns.toString());
            setWelfare(initialData.welfare.toString());
            setWithholdingTax(initialData.withholdingTax.toString());
        }
    }, [initialData, visible]);

    const handleSave = () => {
        onSave({
            grossPay: parseFloat(grossPay) || 0,
            foodAllowance: parseFloat(foodAllowance) || 0,
            laborIns: parseFloat(laborIns) || 0,
            healthIns: parseFloat(healthIns) || 0,
            welfare: parseFloat(welfare) || 0,
            withholdingTax: parseFloat(withholdingTax) || 0,
        });
        onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <TouchableWithoutFeedback onPress={onClose}>
                <View style={styles.overlay}>
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <KeyboardAvoidingView
                            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                            style={styles.container}
                        >
                            <View style={styles.content}>
                                <Text style={styles.title}>修改薪資資訊</Text>

                                <ScrollView showsVerticalScrollIndicator={false}>
                                    <View style={styles.inputRow}>
                                        <View style={[styles.inputGroup, { flex: 1 }]}>
                                            <Text style={styles.label}>每月本薪 (Gross Pay)</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={grossPay}
                                                onChangeText={setGrossPay}
                                                keyboardType="numeric"
                                                placeholder="0"
                                            />
                                        </View>
                                        <View style={[styles.inputGroup, { flex: 1 }]}>
                                            <Text style={styles.label}>伙食津貼 (Food)</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={foodAllowance}
                                                onChangeText={setFoodAllowance}
                                                keyboardType="numeric"
                                                placeholder="0"
                                            />
                                        </View>
                                    </View>

                                    <View style={styles.inputRow}>
                                        <View style={[styles.inputGroup, { flex: 1 }]}>
                                            <Text style={styles.label}>勞保費</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={laborIns}
                                                onChangeText={setLaborIns}
                                                keyboardType="numeric"
                                                placeholder="0"
                                            />
                                        </View>
                                        <View style={[styles.inputGroup, { flex: 1 }]}>
                                            <Text style={styles.label}>健保費</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={healthIns}
                                                onChangeText={setHealthIns}
                                                keyboardType="numeric"
                                                placeholder="0"
                                            />
                                        </View>
                                    </View>

                                    <View style={styles.inputRow}>
                                        <View style={[styles.inputGroup, { flex: 1 }]}>
                                            <Text style={styles.label}>職工福利金 (Welfare)</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={welfare}
                                                onChangeText={setWelfare}
                                                keyboardType="numeric"
                                                placeholder="0"
                                            />
                                        </View>
                                        <View style={[styles.inputGroup, { flex: 1 }]}>
                                            <Text style={styles.label}>預扣所得稅 (Withholding)</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={withholdingTax}
                                                onChangeText={setWithholdingTax}
                                                keyboardType="numeric"
                                                placeholder="0"
                                            />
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
                        </KeyboardAvoidingView>
                    </TouchableWithoutFeedback>
                </View>
            </TouchableWithoutFeedback>
        </Modal>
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
    },
    content: {
        backgroundColor: colors.background,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
        padding: spacing.lg,
        paddingBottom: spacing.xl * 2,
        ...shadows.lg,
        maxHeight: '80%',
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
    inputRow: {
        flexDirection: 'row',
        gap: spacing.md,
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
    actions: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xl,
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
