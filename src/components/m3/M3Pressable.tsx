import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { springs, withAlpha } from '@/theme/m3Tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Props extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Colour of the state layer / ripple (usually the content colour). */
  rippleColor?: string;
  /** Scale while pressed - a quick spring, like the prototype press state. */
  scaleTo?: number;
  borderless?: boolean;
}

/** Pressable with an M3 state layer (Android ripple) and a spring press-scale. */
export function M3Pressable({
  style,
  rippleColor = '#231917',
  scaleTo = 0.97,
  borderless = false,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: Props) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      android_ripple={{ color: withAlpha(rippleColor, 0.16), borderless }}
      onPressIn={(e) => {
        scale.value = withSpring(scaleTo, springs.press);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, springs.press);
        onPressOut?.(e);
      }}
      style={[{ overflow: borderless ? 'visible' : 'hidden' }, style, anim]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
