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
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { colors, spacing, fontSize, fontWeight, radius, shadows } from '../theme';

interface VestingRow {
    vestDate: string;
    units: string;
}

interface RsuSetupModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (data: {
        ticker: string;
        totalUnits: number;
        vestings: Array<{ vestDate: string; units: number }>;
    }) => void;
}

export function RsuSetupModal({ visible, onClose, onSave }: RsuSetupModalProps) {
    const [ticker, setTicker] = useState('');
    const [frequency, setFrequency] = useState(3); // Months diff: 1, 3, 6, 12
    const [startYYYYMM, setStartYYYYMM] = useState(''); // e.g., '2026-06'
    const [vestDay, setVestDay] = useState(''); // e.g., '15'
    const [unitsPerVest, setUnitsPerVest] = useState('');
    const [totalVests, setTotalVests] = useState('');
    const [vestings, setVestings] = useState<VestingRow[]>([]);

    const handleGenerate = () => {
        const uPV = parseFloat(unitsPerVest) || 0;
        const tV = parseInt(totalVests) || 0;
        const vD = parseInt(vestDay) || 1;
        if (startYYYYMM.length < 6 || tV <= 0 || vD < 1 || vD > 31) return;

        const generated: VestingRow[] = [];
        let currentMonth = dayjs(`${startYYYYMM}-01`, 'YYYY-MM-DD');

        for (let i = 0; i < tV; i++) {
            let safeDate = currentMonth.date(Math.min(vD, currentMonth.daysInMonth()));
            generated.push({
                vestDate: safeDate.format('YYYY-MM-DD'),
                units: uPV.toString(),
            });
            currentMonth = currentMonth.add(frequency, 'month');
        }
        setVestings(generated);
    };

    const addVesting = () => setVestings(prev => [...prev, { vestDate: '', units: '' }]);
    const removeVesting = (index: number) => setVestings(prev => prev.filter((_, i) => i !== index));
    const updateVesting = (index: number, field: keyof VestingRow, value: string) => {
        setVestings(prev => prev.map((v, i) => i === index ? { ...v, [field]: value } : v));
    };

    const finalTotalUnits = vestings.reduce((s, v) => s + (parseFloat(v.units) || 0), 0);
    const canSave = ticker.trim() && finalTotalUnits > 0 && vestings.every(v => v.vestDate && typeof v.units === 'string' && v.units.length > 0);

    const handleSave = () => {
        if (!canSave) return;

        onSave({
            ticker: ticker.trim().toUpperCase(),
            totalUnits: finalTotalUnits,
            vestings: vestings.map(v => ({ vestDate: v.vestDate, units: parseFloat(v.units) || 0 })),
        });

        setTicker('');
        setStartYYYYMM('');
        setVestDay('');
        setUnitsPerVest('');
        setTotalVests('');
        setFrequency(3);
        setVestings([]);
        onClose();
    };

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
                            <Text style={styles.title}>新增 RSU 授權</Text>

                            <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }}>
                                {/* Ticker */}
                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>股票代碼 (Ticker)</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="例如：SMCI"
                                        value={ticker}
                                        onChangeText={setTicker}
                                        autoCapitalize="characters"
                                    />
                                </View>

                                {/* Generation config */}
                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>多久領一次？ (歸屬頻率)</Text>
                                    <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
                                        {[
                                            { label: '每月', val: 1 },
                                            { label: '每季', val: 3 },
                                            { label: '每半年', val: 6 },
                                            { label: '每年', val: 12 },
                                        ].map(opt => (
                                            <TouchableOpacity
                                                key={opt.val}
                                                style={[styles.freqBtn, frequency === opt.val && styles.freqBtnActive]}
                                                onPress={() => setFrequency(opt.val)}
                                            >
                                                <Text style={[styles.freqText, frequency === opt.val && styles.freqTextActive]}>{opt.label}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>

                                <View style={{ flexDirection: 'row', gap: spacing.md }}>
                                    <View style={[styles.inputGroup, { flex: 1 }]}>
                                        <Text style={styles.label}>首筆歸屬月份</Text>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="YYYY-MM"
                                            value={startYYYYMM}
                                            onChangeText={setStartYYYYMM}
                                        />
                                    </View>
                                    <View style={[styles.inputGroup, { flex: 1 }]}>
                                        <Text style={styles.label}>固定發放日</Text>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="例如: 15"
                                            value={vestDay}
                                            onChangeText={setVestDay}
                                            keyboardType="numeric"
                                            maxLength={2}
                                        />
                                    </View>
                                </View>

                                <View style={{ flexDirection: 'row', gap: spacing.md }}>
                                    <View style={[styles.inputGroup, { flex: 1 }]}>
                                        <Text style={styles.label}>一次發多少股</Text>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="股數"
                                            value={unitsPerVest}
                                            onChangeText={setUnitsPerVest}
                                            keyboardType="numeric"
                                        />
                                    </View>
                                    <View style={[styles.inputGroup, { flex: 1 }]}>
                                        <Text style={styles.label}>總共分幾次發</Text>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="次數"
                                            value={totalVests}
                                            onChangeText={setTotalVests}
                                            keyboardType="numeric"
                                        />
                                    </View>
                                </View>

                                <View style={{ alignItems: 'flex-end', marginBottom: spacing.md }}>
                                    <TouchableOpacity
                                        style={[styles.saveBtn, { paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, alignSelf: 'stretch' }]}
                                        onPress={handleGenerate}
                                    >
                                        <Text style={styles.saveText}>依設定自動產生明細 ↓</Text>
                                    </TouchableOpacity>
                                </View>

                                {vestings.length > 0 && (
                                    <>
                                        <View style={{ height: 1, backgroundColor: colors.borderLight, marginVertical: spacing.md }} />
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>發放明細 (可手動修改日期與數量)</Text>
                                            {vestings.map((v, i) => (
                                                <View key={i} style={styles.vestingRow}>
                                                    <View style={{ flex: 2 }}>
                                                        <TextInput
                                                            style={styles.input}
                                                            placeholder="YYYY-MM-DD"
                                                            value={v.vestDate}
                                                            onChangeText={val => updateVesting(i, 'vestDate', val)}
                                                        />
                                                    </View>
                                                    <View style={{ flex: 1 }}>
                                                        <TextInput
                                                            style={styles.input}
                                                            placeholder="股數"
                                                            value={v.units.toString()}
                                                            onChangeText={val => updateVesting(i, 'units', val)}
                                                            keyboardType="numeric"
                                                        />
                                                    </View>
                                                    <TouchableOpacity
                                                        onPress={() => removeVesting(i)}
                                                        style={styles.removeBtn}
                                                    >
                                                        <Ionicons name="close-circle" size={22} color={colors.danger} />
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                            <TouchableOpacity style={styles.addVestBtn} onPress={addVesting}>
                                                <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
                                                <Text style={styles.addVestText}>手動插入明細</Text>
                                            </TouchableOpacity>
                                        </View>

                                        {/* Total units summary */}
                                        <View style={styles.totalRow}>
                                            <View>
                                                <Text style={styles.totalLabel}>預計總發放股數</Text>
                                            </View>
                                            <Text style={styles.totalValue}>{finalTotalUnits} 股</Text>
                                        </View>
                                    </>
                                )}
                            </ScrollView>

                            <View style={styles.actions}>
                                <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                    <Text style={styles.cancelText}>取消</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.saveBtn, !canSave && styles.disabledBtn]}
                                    onPress={handleSave}
                                    disabled={!canSave}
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
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    container: {
        width: '100%',
        maxHeight: '90%',
        flexShrink: 1,
    },
    content: {
        backgroundColor: colors.background,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
        padding: spacing.lg,
        paddingBottom: spacing.xl * 3,
        ...shadows.lg,
        maxHeight: '100%',
        flexShrink: 1,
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
    totalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: colors.surfaceAlt,
        padding: spacing.md,
        borderRadius: radius.md,
        marginBottom: spacing.md,
    },
    totalLabel: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    totalValue: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.primary,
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
    vestingRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    removeBtn: {
        padding: 4,
    },
    addVestBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        alignSelf: 'flex-start',
    },
    addVestText: {
        fontSize: fontSize.sm,
        color: colors.primary,
        fontWeight: fontWeight.medium,
    },
    disabledBtn: {
        opacity: 0.5,
    },
    freqBtn: {
        flex: 1,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.xs,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'transparent',
    },
    freqBtnActive: {
        backgroundColor: colors.primary + '11',
        borderColor: colors.primary,
    },
    freqText: {
        color: colors.textSecondary,
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
    },
    freqTextActive: {
        color: colors.primary,
        fontWeight: fontWeight.bold,
    },
});
