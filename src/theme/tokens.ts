import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Forest Journal palette.
 * Warm paper background, deep forest green for action, amber for warmth and
 * moss/sky for the garden illustrations.
 */
export const colors = {
  background: '#F7F2E8',
  backgroundDeep: '#EFE7D7',
  surface: '#FFFDF8',
  surfaceMuted: '#F2EBDD',
  primary: '#2E5A43',
  primaryDeep: '#1F3D2E',
  primarySoft: '#E3EBDD',
  accent: '#D9822B',
  accentSoft: '#F8E7D2',
  /** Warm brown for text/icons on `accentSoft` (6.51:1). */
  accentText: '#6E4A22',
  moss: '#7E9B6A',
  sky: '#A8C6C1',
  skySoft: '#EAF2E6',
  cream: '#FBF4E4',
  text: '#1E2A22',
  muted: '#64705F',
  border: '#E5DCCB',
  /** 4.86:1 on `dangerSoft`, 5.97:1 on `surface`; still a warm brick red. */
  danger: '#AC4029',
  dangerSoft: '#F7E4DE',
  white: '#FFFFFF',
  onDark: '#F4EFE3',
  onDarkMuted: '#C9D4C4',
  overlay: 'rgba(20, 40, 29, 0.42)',
  transparent: 'transparent',
} as const;

export const gradients = {
  hero: ['#1F3D2E', '#3F6B50'] as const,
  garden: ['#EAF2E6', '#FBF4E4'] as const,
  warm: ['#F6E8CF', '#F7F2E8'] as const,
} as const;

/** 4, 8, 12, 16, 20, 24, 32, 40 */
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  pill: 999,
} as const;

export const fonts = {
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  semibold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
  extrabold: 'BeVietnamPro_800ExtraBold',
} as const;

/**
 * Editorial type scale from the UI brief. Line heights are a little generous
 * so Vietnamese diacritics never collide with the next line.
 */
export const text = {
  display: {
    fontFamily: fonts.extrabold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: colors.text,
  },
  h1: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: colors.text,
  },
  h2: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
    color: colors.text,
  },
  h3: {
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 22,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  bodyMedium: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  smallMedium: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  caption: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.4,
    textTransform: 'uppercase' as const,
    color: colors.muted,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  number: {
    fontFamily: fonts.extrabold,
    fontSize: 24,
    lineHeight: 30,
    fontVariant: ['tabular-nums' as const],
    color: colors.text,
  },
} satisfies Record<string, TextStyle>;

export const shadows = {
  card: {
    shadowColor: colors.primaryDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 2,
  },
  floating: {
    shadowColor: colors.primaryDeep,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 6,
  },
  tabBar: {
    shadowColor: colors.primaryDeep,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 8,
  },
} satisfies Record<string, ViewStyle>;

export const layout = {
  screenPadding: spacing.lg,
  screenGap: spacing.md,
  maxContentWidth: 560,
} as const;
