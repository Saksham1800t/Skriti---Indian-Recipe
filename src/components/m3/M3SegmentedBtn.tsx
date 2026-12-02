import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { M3Pressable } from './M3Pressable';
import { MSIcon } from '@/components/shared/MSIcon';
import { colors, type as ty } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: string;
}

interface Props<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  /** Tint of the selected segment. */
  tone?: 'default' | 'error';
}

/** Outlined M3 segmented button (single select). A check replaces the icon on the selected segment. */
export function M3SegmentedBtn<T extends string>({ options, value, onChange, tone = 'default' }: Props<T>) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((opt, i) => {
        const selected = opt.value === value;
        const bg = selected ? (tone === 'error' ? colors.errorContainer : colors.secondaryContainer) : 'transparent';
        const fg = selected ? (tone === 'error' ? colors.onErrorContainer : colors.onSecondaryContainer) : colors.onSurface;
        return (
          <M3Pressable
            key={opt.value}
            rippleColor={fg}
            scaleTo={0.98}
            onPress={() => {
              if (!selected) {
                haptic.tick();
                onChange(opt.value);
              }
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[styles.seg, { backgroundColor: bg }, i > 0 && styles.divider]}
          >
            <View style={styles.content}>
              {selected ? <MSIcon name="check" size={18} color={fg} /> : opt.icon ? <MSIcon name={opt.icon} size={18} color={fg} /> : null}
              <Text style={[ty.labelLarge, { color: fg }]} numberOfLines={1}>
                {opt.label}
              </Text>
            </View>
          </M3Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.outline, overflow: 'hidden' },
  seg: { flex: 1, justifyContent: 'center' },
  divider: { borderLeftWidth: 1, borderLeftColor: colors.outline },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
});
