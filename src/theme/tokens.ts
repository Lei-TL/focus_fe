import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const darkColors = {
  background: '#0B192D',
  backgroundDeep: '#071120',
  surface: '#102035',
  surfaceMuted: 'rgba(255, 255, 255, 0.055)',
  surfaceRaised: '#162A44',
  primary: '#8BCCFF',
  primaryDeep: '#C9E7FF',
  primarySoft: 'rgba(139, 204, 255, 0.13)',
  action: '#2B67C7',
  hero: '#143154',
  accent: '#93D5FF',
  accentSoft: 'rgba(147, 213, 255, 0.12)',
  accentText: '#A4E2FF',
  warm: '#F4B86A',
  warmSoft: 'rgba(244, 184, 106, 0.16)',
  warmBorder: 'rgba(244, 184, 106, 0.32)',
  warmText: '#F8D19E',
  moss: '#9CDACB',
  sky: '#82C1FF',
  skySoft: '#1B3554',
  cream: '#102137',
  text: '#EDF3FB',
  muted: '#9FB3CC',
  border: 'rgba(186, 214, 247, 0.09)',
  hairline: 'rgba(186, 214, 247, 0.055)',
  warning: '#FFC16A',
  danger: '#FF9C9C',
  dangerSoft: 'rgba(255, 140, 140, 0.14)',
  dangerAction: '#B43447',
  white: '#FFFFFF',
  onDark: '#F1F6FF',
  onDarkMuted: '#DCEAFF',
  overlay: 'rgba(4, 10, 20, 0.76)',
  transparent: 'transparent',
} as const;

export type AppColors = { readonly [Role in keyof typeof darkColors]: string };

/** Existing screens still import their default palette directly. */
export const colors = darkColors;

export const lightColors = {
  action: '#256085',
  hero: '#153F57',
  warning: '#814900',
  dangerAction: '#AC4029',
  background: '#F6F3EC',
  backgroundDeep: '#ECE7DC',
  surface: '#FFFFFF',
  surfaceMuted: 'rgba(29, 52, 66, 0.045)',
  surfaceRaised: '#FFFFFF',
  primary: '#245C78',
  primaryDeep: '#153F57',
  primarySoft: '#DCEEF5',
  accent: '#286B87',
  accentSoft: '#E2F1F6',
  accentText: '#214C61',
  warm: '#C27422',
  warmSoft: '#F8EBDC',
  warmBorder: 'rgba(194, 116, 34, 0.28)',
  warmText: '#8A4E10',
  moss: '#6A9C96',
  sky: '#83B9D0',
  skySoft: '#E4F2F7',
  cream: '#F4F9FC',
  text: '#1B2D3B',
  muted: '#5A6E7D',
  border: 'rgba(29, 52, 66, 0.10)',
  hairline: 'rgba(29, 52, 66, 0.07)',
  danger: '#AC4029',
  dangerSoft: '#F7E4DE',
  white: '#FFFFFF',
  onDark: '#F1F8FC',
  onDarkMuted: '#E1F1F7',
  overlay: 'rgba(15, 40, 55, 0.42)',
  transparent: 'transparent',
} as const satisfies AppColors;

export const lightGradients = {
  hero: ['#153F57', '#316E8A'] as const,
  garden: ['#E4F2F7', '#F4F9FC'] as const,
  warm: ['#E0F0F7', '#EDF5F9'] as const,
} as const;

export const gradients = {
  hero: [colors.backgroundDeep, colors.hero] as const,
  garden: [colors.background, colors.surface] as const,
  warm: [colors.surface, colors.background] as const,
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
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  }),
} as const;

/**
 * Editorial type scale from the UI brief. Line heights are a little generous
 * so Vietnamese diacritics never collide with the next line.
 */
export const text = {
  display: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.6,
    color: colors.text,
  },
  h1: {
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.35,
    color: colors.text,
  },
  h2: {
    fontFamily: fonts.semibold,
    fontSize: 21,
    lineHeight: 28,
    letterSpacing: -0.2,
    color: colors.text,
  },
  h3: {
    fontFamily: fonts.semibold,
    fontSize: 16,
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
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 30,
    fontVariant: ['tabular-nums' as const],
    color: colors.text,
  },
} satisfies Record<string, TextStyle>;

export const shadows = {
  card: {
    shadowColor: '#020812',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 2,
  },
  floating: {
    shadowColor: '#020812',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.34,
    shadowRadius: 24,
    elevation: 8,
  },
  tabBar: {
    shadowColor: colors.backgroundDeep,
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

/**
 * The monthly tree's own world: sky behind the tree, bark for the ground and
 * secondary ink, leaf indigo for the one primary action, paper below ground.
 */
export const treeWorld = {
  sky: '#E6F3FA',
  paper: '#FBFCFD',
  bark: '#7A4A2C',
  leaf: '#2B5BA8',
  ink: '#1F2B3A',
  muted: '#55667A',
  rule: '#DCE4EB',
} as const;
