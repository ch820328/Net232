// ═══════════════════════════════════════════════════════════════
// Net232 Design System — Morandi Color Palette
// 莫蘭迪色系：低飽和、灰調、自然柔和
// ═══════════════════════════════════════════════════════════════

export const colors = {
    // ── Background ───────────────────────────────────────────────
    background: '#FAF9F7',
    surface: '#F2F0ED',
    surfaceAlt: '#E8E6E3',

    // ── Primary (霧霾藍綠) ────────────────────────────────────────
    primary: '#7A9E9F',
    primaryLight: '#bfd9daff',
    primaryDark: '#496c6dff',

    // ── Accent (乾燥玫瑰) ─────────────────────────────────────────
    accent: '#C4A0A0',
    accentLight: '#D9BFBF',
    accentDark: '#A07878',

    // ── Neutral Warm (奶油米、焦糖) ──────────────────────────────
    warmNeutral: '#f0e8deff',
    sand: '#D4C4B0',
    caramel: '#997a66ff',

    // ── Border / Separator ────────────────────────────────────────
    border: '#D0CCC8',
    borderLight: '#E4E2DF',

    // ── Text ──────────────────────────────────────────────────────
    textPrimary: '#4A4642',
    textSecondary: '#7A7672',
    textTertiary: '#A8A4A0',
    textInverse: '#FAF9F7',

    // ── Semantic (all in Morandi tone) ───────────────────────────
    success: '#8FAF8F',   // 莫蘭迪綠 — 正收益
    successBg: '#E4EEE4',
    warning: '#C4A870',   // 莫蘭迪黃 — 預警
    warningBg: '#F0E8D8',
    danger: '#B87878',   // 莫蘭迪紅 — 補稅/虧損
    dangerBg: '#EEDDDD',
    info: '#7A9EB8',   // 莫蘭迪藍 — 資訊
    infoBg: '#DDE8F0',
} as const;

export type ColorKey = keyof typeof colors;

// Shadow config (subtle, Morandi style)
export const shadows = {
    sm: {
        shadowColor: '#8A8480',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 2,
    },
    md: {
        shadowColor: '#8A8480',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.10,
        shadowRadius: 8,
        elevation: 4,
    },
    lg: {
        shadowColor: '#8A8480',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 8,
    },
} as const;

// Border radius
export const radius = {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
} as const;

// Spacing
export const spacing = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    '2xl': 48,
} as const;

// Typography
export const fontSize = {
    xs: 11,
    sm: 13,
    base: 15,
    lg: 17,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 38,
} as const;

export const fontWeight = {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
};
