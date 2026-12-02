import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { MSIcon } from '@/components/shared/MSIcon';
import { colors, springs } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';

interface Props {
  value: boolean;
  onValueChange: (next: boolean) => void;
  /** Track colour when on: terracotta (default), Jain leaf-green or Vrat saffron-olive. */
  variant?: 'default' | 'jain' | 'vrat';
  disabled?: boolean;
  accessibilityLabel?: string;
}

const ON_COLOR = { default: colors.primary, jain: colors.jainSuccess, vrat: colors.tertiary } as const;

/**
 * M3 switch: 52x32dp track, thumb morphs 16dp (off) -> 24dp (on) -> 28dp (pressed) with an embedded
 * check icon, exactly like the prototype's `.m3-switch`.
 */
export function M3Switch({ value, onValueChange, variant = 'default', disabled, accessibilityLabel }: Props) {
  const checked = useSharedValue(value ? 1 : 0);
  const pressed = useSharedValue(0);
  const on = ON_COLOR[variant];

  useEffect(() => {
    checked.value = withSpring(value ? 1 : 0, springs.snappy);
  }, [value, checked]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(checked.value, [0, 1], [colors.surfaceContainerHighest, on]),
    borderColor: interpolateColor(checked.value, [0, 1], [colors.outline, on]),
  }));

  const thumb = useAnimatedStyle(() => {
    const base = 16 + 8 * checked.value;
    const size = base + (28 - base) * pressed.value;
    const center = 14 + 20 * checked.value; // 14dp (off) -> 34dp (on), inside the 48dp padding box
    return {
      width: size,
      height: size,
      borderRadius: size / 2,
      left: center - size / 2,
      top: (28 - size) / 2,
      backgroundColor: interpolateColor(checked.value, [0, 1], [colors.outline, colors.onPrimary]),
    };
  });

  const icon = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, checked.value)) }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={8}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 120 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 160 });
      }}
      onPress={() => {
        haptic.tick();
        onValueChange(!value);
      }}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.thumb, thumb]}>
          <Animated.View style={icon}>
            <MSIcon name="check" size={15} color={ON_COLOR[variant]} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 52, height: 32, borderRadius: 16, borderWidth: 2 },
  thumb: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
