import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { colors, radius, shadows, spacing, fontSize, fontWeight } from '../theme';

// ── Card ─────────────────────────────────────────────────────────────────────
interface CardProps {
    children: React.ReactNode;
    style?: ViewStyle;
}
export function Card({ children, style }: CardProps) {
    return <View style={[styles.card, style]}>{children}</View>;
}

// ── SectionTitle ──────────────────────────────────────────────────────────────
interface SectionTitleProps {
    children: React.ReactNode;
    style?: TextStyle;
}
export function SectionTitle({ children, style }: SectionTitleProps) {
    return <Text style={[styles.sectionTitle, style]}>{children}</Text>;
}

// ── Amount ────────────────────────────────────────────────────────────────────
interface AmountProps {
    value: number;
    currency?: string;
    size?: 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
    variant?: 'default' | 'positive' | 'negative' | 'muted';
    style?: TextStyle;
}
export function Amount({ value, currency = 'TWD', size = 'xl', variant = 'default', style }: AmountProps) {
    const isUSD = currency.toUpperCase() === 'USD';
    const formatted = Math.abs(value).toLocaleString('zh-TW', {
        minimumFractionDigits: isUSD ? 2 : 0,
        maximumFractionDigits: isUSD ? 2 : 0,
    });

    const color =
        variant === 'positive' ? colors.success :
            variant === 'negative' ? colors.danger :
                variant === 'muted' ? colors.textTertiary :
                    colors.textPrimary;

    const symbol = isUSD ? '$' : 'NT$';

    return (
        <View style={styles.amountRow}>
            <Text style={[styles.amountCurrency, { color }]}>{symbol}</Text>
            <Text style={[styles.amountValue, { fontSize: fontSize[size], color }, style]}>
                {value < 0 ? '-' : ''}{formatted}
            </Text>
        </View>
    );
}

// ── Tag / Badge ────────────────────────────────────────────────────────────────
interface TagProps {
    label: string;
    variant?: 'success' | 'danger' | 'warning' | 'info' | 'neutral';
}
export function Tag({ label, variant = 'neutral' }: TagProps) {
    const bg = {
        success: colors.successBg, danger: colors.dangerBg,
        warning: colors.warningBg, info: colors.infoBg, neutral: colors.surfaceAlt,
    }[variant];
    const fg = {
        success: colors.success, danger: colors.danger,
        warning: colors.warning, info: colors.info, neutral: colors.textSecondary,
    }[variant];
    return (
        <View style={[styles.tag, { backgroundColor: bg }]}>
            <Text style={[styles.tagText, { color: fg }]}>{label}</Text>
        </View>
    );
}

// ── Divider ───────────────────────────────────────────────────────────────────
export function Divider({ style }: { style?: ViewStyle }) {
    return <View style={[styles.divider, style]} />;
}

// ── Row (label + value) ───────────────────────────────────────────────────────
interface RowProps {
    label: string;
    value: string;
    valueColor?: string;
    valueStyle?: TextStyle;
}
export function InfoRow({ label, value, valueColor, valueStyle }: RowProps) {
    return (
        <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{label}</Text>
            <Text style={[styles.infoValue, valueColor ? { color: valueColor } : null, valueStyle]}>{value}</Text>
        </View>
    );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        ...shadows.sm,
    },
    sectionTitle: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.semibold,
        color: colors.textTertiary,
        letterSpacing: 1.2,
        textTransform: 'uppercase',
        marginBottom: spacing.sm,
    },
    amountRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 4,
    },
    amountCurrency: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        marginBottom: 3,
    },
    amountValue: {
        fontWeight: fontWeight.bold,
        letterSpacing: -0.5,
    },
    tag: {
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
        borderRadius: radius.sm,
    },
    tagText: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.semibold,
    },
    divider: {
        height: 1,
        backgroundColor: colors.borderLight,
        marginVertical: spacing.md,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 6,
    },
    infoLabel: {
        fontSize: fontSize.base,
        color: colors.textSecondary,
    },
    infoValue: {
        fontSize: fontSize.base,
        fontWeight: fontWeight.medium,
        color: colors.textPrimary,
    },
});
