import { MD3LightTheme, configureFonts } from 'react-native-paper';
import { colors, fonts } from './m3Tokens';

/** React Native Paper MD3 theme wired to the Skriti tonal palette and typefaces. */
export const m3Theme = {
  ...MD3LightTheme,
  roundness: 3,
  // Paper maps weights onto one family; Skriti's own <Txt> applies Fraunces / Plus Jakarta per M3 role.
  fonts: configureFonts({ config: { fontFamily: fonts.regular } }),
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.onPrimary,
    primaryContainer: colors.primaryContainer,
    onPrimaryContainer: colors.onPrimaryContainer,
    secondary: colors.secondary,
    onSecondary: colors.onSecondary,
    secondaryContainer: colors.secondaryContainer,
    onSecondaryContainer: colors.onSecondaryContainer,
    tertiary: colors.tertiary,
    onTertiary: colors.onTertiary,
    tertiaryContainer: colors.tertiaryContainer,
    onTertiaryContainer: colors.onTertiaryContainer,
    error: colors.error,
    errorContainer: colors.errorContainer,
    onErrorContainer: colors.onErrorContainer,
    background: colors.surface,
    onBackground: colors.onSurface,
    surface: colors.surface,
    onSurface: colors.onSurface,
    surfaceVariant: colors.surfaceContainerHighest,
    onSurfaceVariant: colors.onSurfaceVariant,
    outline: colors.outline,
    outlineVariant: colors.outlineVariant,
    elevation: {
      level0: 'transparent',
      level1: colors.surfaceContainerLow,
      level2: colors.surfaceContainer,
      level3: colors.surfaceContainerHigh,
      level4: colors.surfaceContainerHigh,
      level5: colors.surfaceContainerHighest,
    },
  },
};
