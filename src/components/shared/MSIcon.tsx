import React from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { useAnimatedStyle, withTiming, type SharedValue } from 'react-native-reanimated';
import { MATERIAL_ICONS } from './materialIcons.generated';
import { colors } from '@/theme/m3Tokens';

export type MSIconName = string;

interface Props {
  name: MSIconName;
  size?: number;
  color?: string;
  /** Material Symbols FILL axis: false = outlined (FILL 0), true = filled (FILL 1). */
  filled?: boolean;
}

/** Material Symbols (Rounded, wght 400) rendered with react-native-svg - identical on Android and iOS. */
export const MSIcon = React.memo(function MSIcon({ name, size = 24, color = colors.onSurface, filled = false }: Props) {
  const icon = MATERIAL_ICONS[name] ?? MATERIAL_ICONS.check;
  return (
    <Svg width={size} height={size} viewBox="0 -960 960 960">
      <Path d={filled ? icon.fill : icon.outline} fill={color} />
    </Svg>
  );
});

interface MorphProps extends Omit<Props, 'filled'> {
  /** true/false animates with a timing; a SharedValue (0..1) drives the cross-fade directly. */
  fill: boolean | SharedValue<number>;
}

/** Icon whose FILL axis animates between outlined and filled (the FILL 0 to 1 morph of M3 nav icons). */
export function MSIconMorph({ name, size = 24, color = colors.onSurface, fill }: MorphProps) {
  const icon = MATERIAL_ICONS[name] ?? MATERIAL_ICONS.check;
  const filledStyle = useAnimatedStyle(() => {
    if (typeof fill === 'boolean') return { opacity: withTiming(fill ? 1 : 0, { duration: 220 }) };
    return { opacity: fill.value };
  });
  const outlineStyle = useAnimatedStyle(() => {
    if (typeof fill === 'boolean') return { opacity: withTiming(fill ? 0 : 1, { duration: 220 }) };
    return { opacity: 1 - fill.value };
  });
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ position: 'absolute' }, outlineStyle]}>
        <Svg width={size} height={size} viewBox="0 -960 960 960">
          <Path d={icon.outline} fill={color} />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute' }, filledStyle]}>
        <Svg width={size} height={size} viewBox="0 -960 960 960">
          <Path d={icon.fill} fill={color} />
        </Svg>
      </Animated.View>
    </View>
  );
}
