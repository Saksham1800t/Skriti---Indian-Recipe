/**
 * Skriti Material Design 3 tokens - ported 1:1 from prototype/skriti.html.
 * Warm terracotta / saffron tonal palette with a Jain leaf-green accent.
 */
import { Easing } from 'react-native-reanimated';

export const colors = {
  primary: '#9C4221',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDBCF',
  onPrimaryContainer: '#380D00',

  secondary: '#77574D',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#FFDBCF',
  onSecondaryContainer: '#2C150E',

  tertiary: '#6B5E2F',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#F5E2A7',
  onTertiaryContainer: '#231B00',

  jainSuccess: '#1B6D38',
  jainContainer: '#B9F3C4',
  onJainContainer: '#00210B',

  error: '#BA1A1A',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#410002',

  surface: '#FFF8F6',
  onSurface: '#231917',
  onSurfaceVariant: '#53433F',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FFF1EC',
  surfaceContainer: '#FCEAE4',
  surfaceContainerHigh: '#F6E4DE',
  surfaceContainerHighest: '#F0DFD9',

  outline: '#85736E',
  outlineVariant: '#D8C2BC',
  scrim: '#000000',
  /** Spring-green used for the Skriti leaf in the logo. */
  leaf: '#81C995',
  saffron: '#F5E2A7',
} as const;

export type ColorRole = keyof typeof colors;

/** Font family names registered in app/_layout.tsx via expo-font. */
export const fonts = {
  displaySemi: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semi: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extra: 'PlusJakartaSans_800ExtraBold',
} as const;

/** M3 type scale (sizes in sp). Fraunces for display/headline, Plus Jakarta Sans for the rest. */
export const type = {
  displaySmall: { fontFamily: fonts.displayBold, fontSize: 36, lineHeight: 44, letterSpacing: 0 },
  headlineMedium: { fontFamily: fonts.displayBold, fontSize: 28, lineHeight: 36, letterSpacing: 0 },
  headlineSmall: { fontFamily: fonts.displaySemi, fontSize: 24, lineHeight: 32, letterSpacing: 0 },
  titleLarge: { fontFamily: fonts.displaySemi, fontSize: 22, lineHeight: 28, letterSpacing: 0 },
  titleMedium: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 24, letterSpacing: 0.1 },
  titleSmall: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  bodyLarge: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, letterSpacing: 0.3 },
  bodyMedium: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, letterSpacing: 0.25 },
  bodySmall: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  labelLarge: { fontFamily: fonts.semi, fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  labelMedium: { fontFamily: fonts.semi, fontSize: 12, lineHeight: 16, letterSpacing: 0.5 },
  labelSmall: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 16, letterSpacing: 0.5 },
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, huge: 32 } as const;

/** M3 shape scale. */
export const shape = { xs: 4, sm: 8, md: 12, lg: 16, xl: 28, full: 999 } as const;

/** M3 emphasized motion curves (cubic-bezier from the prototype CSS variables). */
export const easing = {
  emphasized: Easing.bezier(0.2, 0.0, 0, 1.0),
  emphasizedDecelerate: Easing.bezier(0.05, 0.7, 0.1, 1.0),
  emphasizedAccelerate: Easing.bezier(0.3, 0.0, 0.8, 0.15),
} as const;

/** Spring presets used for presses, thumbs, pills and sheets. */
export const springs = {
  press: { damping: 14, stiffness: 420, mass: 0.6 },
  snappy: { damping: 18, stiffness: 320, mass: 0.7 },
  bouncy: { damping: 11, stiffness: 260, mass: 0.7 },
  sheet: { damping: 26, stiffness: 240, mass: 0.9 },
} as const;

/**
 * Calm, non-bouncy motion for dense UI (chip grids, counters, selection states). Springs with overshoot are
 * reserved for deliberate moments: sheets, the swipe deck and celebratory feedback.
 */
export const motion = {
  fast: 120,
  base: 180,
  slow: 240,
} as const;

export const elevation = {
  level1: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  level2: { shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  level3: { shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
} as const;

/** Applies an M3 state-layer opacity on top of a colour (hover 8%, press 12-14%). */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}
