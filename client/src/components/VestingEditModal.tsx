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
    Switch
} from 'react-native';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../theme';

interface VestingEditModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (id: string, updates: {
        vestDate: string;
        units: number;
        status: string;
        actualPrice?: number;
        actualFxRate?: number
    }) => void;
    vesting: any | null;
}

export function VestingEditModal({ visible, onClose, onSave, vesting }: VestingEditModalProps) {
    const [vestDate, setVestDate] = useState('');
    const [units, setUnits] = useState('');
    const [isVested, setIsVested] = useState(false);
    const [actualPrice, setActualPrice] = useState('');
    const [actualFxRate, setActualFxRate] = useState('');

    useEffect(() => {
        if (vesting) {
            setVestDate(vesting.vestDate || '');
            setUnits(vesting.units?.toString() || '');
            setIsVested(vesting.status === 'VESTED');
            setActualPrice(vesting.actualPrice?.toString() || '');
            setActualFxRate(vesting.actualFxRate?.toString() || '');
        }
    }, [vesting]);

    const handleSave = () => {
        if (!vesting) return;
        onSave(vesting.id, {
            vestDate,
            units: parseFloat(units) || 0,
            status: isVested ? 'VESTED' : 'PENDING',
            actualPrice: actualPrice ? parseFloat(actualPrice) : undefined,
            actualFxRate: actualFxRate ? parseFloat(actualFxRate) : undefined,
        });
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
                <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                    <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()} style={styles.container}>
                        <View style={styles.content}>
                            <Text style={styles.title}>編輯歸屬明細</Text>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>歸屬日期 (YYYY-MM-DD)</Text>
                                <TextInput style={styles.input} value={vestDate} onChangeText={setVestDate} />
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>歸屬股數</Text>
                                <TextInput style={styles.input} value={units} onChangeText={setUnits} keyboardType="numeric" />
                            </View>

                            <View style={[styles.inputGroup, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm }]}>
                                <Text style={styles.label}>是否已行使 (Vested)?</Text>
                                <Switch value={isVested} onValueChange={setIsVested} />
                            </View>

                            {isVested && (
                                <View style={{ flexDirection: 'row', gap: spacing.md }}>
                                    <View style={[styles.inputGroup, { flex: 1 }]}>
                                        <Text style={styles.label}>當時股價 (USD)</Text>
                                        <TextInput style={styles.input} value={actualPrice} onChangeText={setActualPrice} keyboardType="numeric" placeholder="例如: 120" />
                                    </View>
                                    <View style={[styles.inputGroup, { flex: 1 }]}>
                                        <Text style={styles.label}>當時匯率 (USD/TWD)</Text>
                                        <TextInput style={styles.input} value={actualFxRate} onChangeText={setActualFxRate} keyboardType="numeric" placeholder="例如: 31.5" />
                                    </View>
                                </View>
                            )}

                            <View style={styles.actions}>
                                <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                    <Text style={styles.cancelText}>取消</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                                    <Text style={styles.saveText}>更新</Text>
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
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    container: { width: '100%' },
    content: {
        backgroundColor: colors.background, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
        padding: spacing.lg, paddingBottom: spacing.xl * 3, ...shadows.lg, maxHeight: '90%', flexShrink: 1,
    },
    title: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.textPrimary, marginBottom: spacing.lg, textAlign: 'center' },
    inputGroup: { marginBottom: spacing.md },
    label: { fontSize: fontSize.sm, color: colors.textSecondary, marginBottom: 6, marginLeft: 4 },
    input: { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, padding: spacing.md, fontSize: fontSize.base, color: colors.textPrimary, borderWidth: 1, borderColor: colors.borderLight },
    actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
    cancelBtn: { flex: 1, padding: spacing.md, alignItems: 'center', borderRadius: radius.lg, backgroundColor: colors.surfaceAlt },
    cancelText: { color: colors.textSecondary, fontWeight: fontWeight.semibold },
    saveBtn: { flex: 2, padding: spacing.md, alignItems: 'center', borderRadius: radius.lg, backgroundColor: colors.primary },
    saveText: { color: colors.textInverse, fontWeight: fontWeight.semibold },
});
