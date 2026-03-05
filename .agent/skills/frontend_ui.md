---
name: Frontend UI Design
description: 莫蘭迪色系設計系統、React Native UI 元件規範
---

# Skill: Frontend UI Design (Morandi)

## 莫蘭迪色系設計系統 (Morandi Color System)

莫蘭迪色系以低飽和、灰調、自然柔和為特色，帶來靜謐、愜意的美感。

### 核心色彩 Token

```typescript
export const colors = {
  // 主色調 (Primary — 霧霾藍綠)
  primary:       '#7A9E9F',
  primaryLight:  '#A8C5C6',
  primaryDark:   '#5A7E7F',

  // 輔助色 (Accent — 乾燥玫瑰)
  accent:        '#C4A0A0',
  accentLight:   '#D9BFBF',
  accentDark:    '#A07878',

  // 暖調中性 (Warm Neutral — 奶油米)
  warmNeutral:   '#E8DDD0',
  sand:          '#D4C4B0',
  caramel:       '#B8A090',

  // 冷調中性 (Cool Neutral — 霧灰)
  surface:       '#F2F0ED',
  surfaceAlt:    '#E8E6E3',
  border:        '#D0CCC8',

  // 背景
  background:    '#FAF9F7',

  // 文字
  textPrimary:   '#4A4642',
  textSecondary: '#7A7672',
  textTertiary:  '#A8A4A0',

  // 功能性
  success:       '#8FAF8F',  // 莫蘭迪綠
  warning:       '#C4A870',  // 莫蘭迪黃
  danger:        '#B87878',  // 莫蘭迪紅
  info:          '#7A9EB8',  // 莫蘭迪藍
};
```

### 字體規範

```typescript
export const typography = {
  fontFamily: {
    regular: 'System',
    medium:  'System',
    bold:    'System',
  },
  fontSize: {
    xs:   11,
    sm:   13,
    base: 15,
    lg:   17,
    xl:   20,
    '2xl': 24,
    '3xl': 30,
  },
  lineHeight: {
    tight:  1.2,
    normal: 1.5,
    loose:  1.8,
  },
};
```

### 間距規範

```typescript
export const spacing = {
  xs:   4,
  sm:   8,
  md:   16,
  lg:   24,
  xl:   32,
  '2xl': 48,
};
```

### 元件設計原則
1. **極簡至上**: 每個畫面只有一個核心行動指引，減少認知負擔。
2. **優雅陰影**: 使用超淺的 `elevation: 2` 搭配 `shadowColor: colors.textTertiary`。
3. **圓角一致性**: Card → `borderRadius: 16`，Button → `borderRadius: 12`，Tag → `borderRadius: 8`。
4. **間距呼吸**: 使用 `spacing.lg` (24) 作為各 Section 之間的主要間距。
