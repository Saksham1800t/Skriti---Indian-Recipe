import React from 'react';
import { Text, type TextProps } from 'react-native';
import { colors, type as scale } from '@/theme/m3Tokens';

interface Props extends TextProps {
  variant?: keyof typeof scale;
  color?: string;
}

/** Text with the M3 type scale (Fraunces for display/headline, Plus Jakarta Sans for the rest). */
export function Txt({ variant = 'bodyMedium', color = colors.onSurface, style, ...rest }: Props) {
  return <Text {...rest} style={[scale[variant], { color }, style]} />;
}
