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

interface MarketSettingsModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (smciPrice: number, usdTwdRate: number) => void;
    currentSmci: number;
    currentUsdTwd: number;
}

export function MarketSettingsModal({ visible, onClose, onSave, currentSmci, currentUsdTwd }: MarketSettingsModalProps) {
    const [smciStr, setSmciStr] = useState('');
    const [usdTwdStr, setUsdTwdStr] = useState('');

    useEffect(() => {
        if (visible) {
            setSmciStr(currentSmci?.toString() || '');
            setUsdTwdStr(currentUsdTwd?.toString() || '');
        }
    }, [visible, currentSmci, currentUsdTwd]);

    const handleSave = () => {
        onSave(parseFloat(smciStr) || 0, parseFloat(usdTwdStr) || 0);
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'center' }}>
                <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                    <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()} style={styles.container}>
                        <View style={styles.content}>
                            <Text style={styles.title}>全域股價與匯率設定</Text>
                            <Text style={styles.subtitle}>未來將提供即時抓取，目前開放手動設定估值參考</Text>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>當前 SMCI 股價 (USD)</Text>
                                <TextInput style={styles.input} value={smciStr} onChangeText={setSmciStr} keyboardType="numeric" />
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>美金/台幣 匯率 (USD/TWD)</Text>
                                <TextInput style={styles.input} value={usdTwdStr} onChangeText={setUsdTwdStr} keyboardType="numeric" />
                            </View>

                            <View style={styles.actions}>
                                <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                    <Text style={styles.cancelText}>取消</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                                    <Text style={styles.saveText}>儲存設定</Text>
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
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.xl },
    container: { width: '100%' },
    content: {
        backgroundColor: colors.background, borderRadius: radius.xl,
        padding: spacing.lg, ...shadows.lg, maxHeight: '90%', flexShrink: 1,
    },
    title: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.textPrimary, marginBottom: 8, textAlign: 'center' },
    subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginBottom: spacing.lg, textAlign: 'center' },
    inputGroup: { marginBottom: spacing.md },
    label: { fontSize: fontSize.sm, color: colors.textSecondary, marginBottom: 6, marginLeft: 4 },
    input: { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, padding: spacing.md, fontSize: fontSize.base, color: colors.textPrimary, borderWidth: 1, borderColor: colors.borderLight },
    actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
    cancelBtn: { flex: 1, padding: spacing.md, alignItems: 'center', borderRadius: radius.lg, backgroundColor: colors.surfaceAlt },
    cancelText: { color: colors.textSecondary, fontWeight: fontWeight.semibold },
    saveBtn: { flex: 2, padding: spacing.md, alignItems: 'center', borderRadius: radius.lg, backgroundColor: colors.primary },
    saveText: { color: colors.textInverse, fontWeight: fontWeight.semibold },
});
