import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, easing, withAlpha } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface Props {
  checked: boolean;
  onChange: (next: boolean) => void;
  variant?: 'default' | 'jain';
  disabled?: boolean;
  accessibilityLabel?: string;
}

const DASH = 16;

/** M3 checkbox: 18dp box, 3dp radius, 34dp touch target, with an SVG check that draws itself (stroke-dashoffset). */
export function M3Checkbox({ checked, onChange, variant = 'default', disabled, accessibilityLabel }: Props) {
  const p = useSharedValue(checked ? 1 : 0);
  const pop = useSharedValue(1);
  const on = variant === 'jain' ? colors.jainSuccess : colors.primary;

  useEffect(() => {
    p.value = withTiming(checked ? 1 : 0, { duration: 240, easing: easing.emphasizedDecelerate });
    if (checked) pop.value = withSequence(withTiming(0.86, { duration: 70 }), withSpring(1, { damping: 8, stiffness: 300 }));
  }, [checked, p, pop]);

  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], ['rgba(0,0,0,0)', on]),
    borderColor: interpolateColor(p.value, [0, 1], [colors.onSurfaceVariant, on]),
    transform: [{ scale: pop.value }],
  }));

  const check = useAnimatedProps(() => ({ strokeDashoffset: DASH * (1 - p.value) }));

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      android_ripple={{ color: withAlpha(on, 0.2), radius: 20, borderless: true }}
      onPress={() => {
        haptic.tap();
        onChange(!checked);
      }}
      style={[styles.target, { opacity: disabled ? 0.4 : 1 }]}
    >
      <Animated.View style={[styles.box, box]}>
        <View style={{ width: 14, height: 14 }}>
          <Svg width={14} height={14} viewBox="0 0 14 14">
            <AnimatedPath
              d="M2.4 7.2 L5.6 10.3 L11.6 3.7"
              stroke="#FFFFFF"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={DASH}
              animatedProps={check}
            />
          </Svg>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  box: { width: 18, height: 18, borderRadius: 3, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
