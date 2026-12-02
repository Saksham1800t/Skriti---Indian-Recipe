import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { M3Pressable } from './M3Pressable';
import { MSIcon } from '@/components/shared/MSIcon';
import { colors, easing, motion, type as ty } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  /** Leading content shown while unselected (e.g. an ingredient icon). The check replaces it when selected. */
  leading?: React.ReactNode;
  /** Trailing content (e.g. the expiring-soon clock button). */
  trailing?: React.ReactNode;
  variant?: 'default' | 'error' | 'jain';
  disabled?: boolean;
  compact?: boolean;
}

const SELECTED_BG = { default: colors.secondaryContainer, error: colors.errorContainer, jain: colors.jainContainer } as const;
const SELECTED_FG = { default: colors.onSecondaryContainer, error: colors.onErrorContainer, jain: colors.onJainContainer } as const;

/**
 * M3 filter chip: 32dp, 8dp radius. Selecting reveals a leading check (eased width 0 -> 18dp), the
 * fill cross-fades to the container colour, and presses scale slightly with a light haptic.
 */
export function M3FilterChip({ label, selected, onPress, onLongPress, leading, trailing, variant = 'default', disabled, compact }: Props) {
  const sel = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    sel.value = withTiming(selected ? 1 : 0, { duration: motion.base, easing: easing.emphasized });
  }, [selected, sel]);

  const container = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(sel.value, [0, 1], [colors.surfaceContainerLowest, SELECTED_BG[variant]]),
    borderColor: interpolateColor(sel.value, [0, 1], [colors.outlineVariant, SELECTED_BG[variant]]),
  }));
  const checkWrap = useAnimatedStyle(() => ({
    width: 18 * Math.min(1, Math.max(0, sel.value)),
    opacity: Math.min(1, Math.max(0, sel.value)),
    marginRight: 4 * Math.min(1, Math.max(0, sel.value)),
  }));

  const fg = selected ? SELECTED_FG[variant] : colors.onSurfaceVariant;

  return (
    <Animated.View style={[styles.chip, compact && styles.compact, container, disabled && { opacity: 0.4 }]}>
      <M3Pressable
        disabled={disabled}
        rippleColor={fg}
        scaleTo={0.98}
        onPress={() => {
          haptic.tap();
          onPress();
        }}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityState={{ selected, disabled }}
        accessibilityLabel={label}
        style={[styles.inner, { paddingLeft: leading || selected ? 8 : 12, paddingRight: trailing ? 4 : 12 }]}
      >
        <Animated.View style={[styles.checkWrap, checkWrap]}>
          <MSIcon name="check" size={16} color={fg} />
        </Animated.View>
        {!selected && leading ? <View style={{ marginRight: 6 }}>{leading}</View> : null}
        {selected && leading ? <View style={{ marginRight: 6 }}>{leading}</View> : null}
        <Text numberOfLines={1} style={[ty.labelLarge, { color: fg, fontFamily: selected ? 'PlusJakartaSans_700Bold' : 'PlusJakartaSans_600SemiBold' }]}>
          {label}
        </Text>
        {trailing}
      </M3Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: { height: 32, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  compact: { height: 28 },
  inner: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  checkWrap: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', height: 18 },
});
