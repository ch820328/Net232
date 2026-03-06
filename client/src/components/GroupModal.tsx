import React, { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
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
import { seedDefaultGroups } from '../db/writes';
import { Amount, Divider } from './ui';

const GROUP_COLORS = [
    '#7A9E9F', // primary (霧霾藍綠)
    '#C4A0A0', // accent (乾燥玫瑰)
    '#8FAF8F', // success green
    '#7A9EB8', // info blue
    '#C4A870', // warning gold
    '#B87878', // danger muted red
    '#9B8EC4', // lavender
];

interface GroupModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (data: { id?: string; name: string; color: string }) => void;
    groups?: BudgetGroup[];
    onDelete?: (id: string) => void;
}

export function GroupModal({ visible, onClose, onSave, groups = [], onDelete }: GroupModalProps) {
    const [name, setName] = useState('');
    const [selectedColor, setSelectedColor] = useState(GROUP_COLORS[0]);
    const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

    const resetForm = () => {
        setName('');
        setSelectedColor(GROUP_COLORS[0]);
        setEditingGroupId(null);
    };

    useEffect(() => {
        if (!visible) {
            resetForm();
        }
    }, [visible]);

    const handleSelectGroup = (group: BudgetGroup) => {
        setEditingGroupId(group.id);
        setName(group.name);
        setSelectedColor(group.color || GROUP_COLORS[0]);
    };

    const handleSave = () => {
        if (!name.trim()) return;
        onSave({ id: editingGroupId || undefined, name: name.trim(), color: selectedColor });
        resetForm();
        if (!editingGroupId) {
            // If it was a new group, we might want to stay open or close? 
            // The user requested to see "current groups below", so maybe keep open to manage more.
        } else {
            setEditingGroupId(null);
            setName('');
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={onClose}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.container}>
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    >
                        <View style={styles.content}>
                            <Text style={styles.title}>
                                {editingGroupId ? '編輯群組' : '新增群組'}
                            </Text>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>群組名稱</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="例如：生活、保險、投資..."
                                    value={name}
                                    onChangeText={setName}
                                    autoFocus={true}
                                />
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>顏色</Text>
                                <View style={styles.colorGrid}>
                                    {GROUP_COLORS.map(c => (
                                        <TouchableOpacity
                                            key={c}
                                            style={[
                                                styles.colorBtn,
                                                { backgroundColor: c },
                                                selectedColor === c && styles.colorBtnActive,
                                            ]}
                                            onPress={() => setSelectedColor(c)}
                                        />
                                    ))}
                                </View>
                            </View>

                            <View style={styles.actions}>
                                <TouchableOpacity style={styles.cancelBtn} onPress={editingGroupId ? () => setEditingGroupId(null) : onClose}>
                                    <Text style={styles.cancelText}>{editingGroupId ? '取消編輯' : '關閉'}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.saveBtn, !name.trim() && styles.disabledBtn]}
                                    onPress={handleSave}
                                    disabled={!name.trim()}
                                >
                                    <Text style={styles.saveText}>{editingGroupId ? '更新群組' : '儲存新增'}</Text>
                                </TouchableOpacity>
                            </View>

                            {groups.length > 0 && !editingGroupId ? (
                                <View style={styles.manageSection}>
                                    <Divider style={{ marginVertical: spacing.lg }} />
                                    <Text style={styles.subTitle}>現有群組 (點擊編輯)</Text>
                                    <ScrollView
                                        style={styles.groupList}
                                        showsVerticalScrollIndicator={false}
                                        keyboardShouldPersistTaps="handled"
                                    >
                                        {groups.map(g => (
                                            <View key={g.id} style={styles.groupListItem}>
                                                <TouchableOpacity
                                                    style={styles.groupListInfo}
                                                    onPress={() => handleSelectGroup(g)}
                                                >
                                                    <View style={[styles.groupListDot, { backgroundColor: g.color || colors.primary }]} />
                                                    <Text style={styles.groupListName}>{g.name}</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    onPress={() => onDelete && onDelete(g.id)}
                                                    style={styles.deleteAction}
                                                >
                                                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                                                </TouchableOpacity>
                                            </View>
                                        ))}
                                    </ScrollView>
                                </View>
                            ) : !editingGroupId && (
                                <TouchableOpacity
                                    style={styles.seedBtn}
                                    onPress={() => seedDefaultGroups()}
                                >
                                    <Text style={styles.seedBtnText}>✨ 加入預設群組 (生活、住所、保險...)</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </View>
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
    container: { width: '100%' },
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
    inputGroup: { marginBottom: spacing.md },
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
    colorGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    colorBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    colorBtnActive: {
        borderColor: colors.textPrimary,
        borderWidth: 3,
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
    disabledBtn: { opacity: 0.5 },
    manageSection: {
        marginTop: spacing.sm,
        maxHeight: '100%',
    },
    subTitle: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.bold,
        color: colors.textSecondary,
        marginBottom: spacing.sm,
    },
    groupList: {
        marginTop: spacing.sm,
    },
    groupListItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    groupListInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    groupListDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        marginRight: spacing.sm,
    },
    groupListName: {
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    deleteAction: {
        padding: 4,
    },
    seedBtn: {
        marginTop: spacing.md,
        padding: spacing.md,
        borderRadius: radius.lg,
        backgroundColor: colors.primaryLight,
        borderWidth: 1,
        borderColor: colors.primary,
        borderStyle: 'dashed',
        alignItems: 'center',
    },
    seedBtnText: {
        fontSize: fontSize.sm,
        color: colors.primaryDark,
        fontWeight: fontWeight.semibold,
    },
});
