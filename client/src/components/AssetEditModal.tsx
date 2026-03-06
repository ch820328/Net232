import React, { useState, useEffect } from 'react';
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../theme';

interface AssetEditModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (data: {
        id?: string;
        name: string;
        amount: number;
        category: string;
    }) => void;
    initialData: any | null;
}

const CATEGORIES = [
    { id: 'liquid', label: '流動資產 (如活存)', color: colors.success },
    { id: 'investment', label: '投資資產 (如股票)', color: colors.primary },
    { id: 'fixed', label: '固定資產 (如房地)', color: colors.accent },
];

export function AssetEditModal({ visible, onClose, onSave, initialData }: AssetEditModalProps) {
    const [name, setName] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('liquid');

    useEffect(() => {
        if (initialData) {
            setName(initialData.name || '');
            setAmount(initialData.amount?.toString() || '');
            setCategory(initialData.category || 'liquid');
        } else {
            setName('');
            setAmount('');
            setCategory('liquid');
        }
    }, [initialData, visible]);

    const handleSave = () => {
        if (!name || !amount) return;
        onSave({
            id: initialData?.id,
            name,
            amount: parseFloat(amount) || 0,
            category
        });
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
                <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                    <TouchableOpacity activeOpacity={1} style={styles.content}>
                        <View style={styles.header}>
                            <Text style={styles.title}>{initialData ? '編輯資產' : '新增資產'}</Text>
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>資產名稱</Text>
                            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="例如: 台銀活存、美股帳戶..." />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>金額 (TWD)</Text>
                            <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="請輸入金額" />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>分類</Text>
                            <View style={styles.categoryRow}>
                                {CATEGORIES.map(cat => (
                                    <TouchableOpacity
                                        key={cat.id}
                                        style={[
                                            styles.catBtn,
                                            category === cat.id && { backgroundColor: cat.color, borderColor: cat.color }
                                        ]}
                                        onPress={() => setCategory(cat.id)}
                                    >
                                        <Text style={[styles.catText, category === cat.id && { color: '#fff' }]}>{cat.id === 'liquid' ? '流動' : cat.id === 'investment' ? '投資' : '固定'}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        <View style={styles.actions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                <Text style={styles.cancelText}>取消</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.saveBtn, (!name || !amount) && { opacity: 0.5 }]} onPress={handleSave} disabled={!name || !amount}>
                                <Text style={styles.saveText}>{initialData ? '更新' : '儲存'}</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    content: { backgroundColor: colors.background, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, maxHeight: '90%' },
    header: { marginBottom: spacing.lg },
    title: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.textPrimary },
    inputGroup: { marginBottom: spacing.md },
    label: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary, marginBottom: spacing.xs },
    input: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, fontSize: fontSize.base, borderWidth: 1, borderColor: colors.borderLight },
    categoryRow: { flexDirection: 'row', gap: spacing.sm },
    catBtn: { flex: 1, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
    catText: { fontSize: fontSize.sm, color: colors.textSecondary },
    actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
    cancelBtn: { flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surface },
    cancelText: { color: colors.textSecondary, fontWeight: fontWeight.bold },
    saveBtn: { flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.primary },
    saveText: { color: '#fff', fontWeight: fontWeight.bold },
});
