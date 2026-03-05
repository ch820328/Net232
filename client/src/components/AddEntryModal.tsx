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
    Keyboard
} from 'react-native';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../theme';

interface AddEntryModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (category: string, amount: number) => void;
}

export function AddEntryModal({ visible, onClose, onSave }: AddEntryModalProps) {
    const [category, setCategory] = useState('');
    const [amount, setAmount] = useState('');

    const handleSave = () => {
        if (!category || !amount) return;
        onSave(category, parseFloat(amount));
        setCategory('');
        setAmount('');
        onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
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
                                <Text style={styles.title}>新增支出預算</Text>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>項目名稱</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="例如：房租、晚餐..."
                                        value={category}
                                        onChangeText={setCategory}
                                        autoFocus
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
});
