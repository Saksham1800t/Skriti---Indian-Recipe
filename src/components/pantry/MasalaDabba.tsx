import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { useApp } from '@/state/AppStore';
import { colors, easing, motion } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';

/** The 7 bowls of an Indian masala dabba: jeera in the centre, six spices around it (angles from the prototype). */
const BOWLS: { key: string; label: string; angle: number | null }[] = [
  { key: 'cumin', label: 'Jeera', angle: null },
  { key: 'turmeric', label: 'Haldi', angle: 0 },
  { key: 'red_chili', label: 'Lal Mirch', angle: 60 },
  { key: 'mustard_seeds', label: 'Rai', angle: 120 },
  { key: 'hing', label: 'Hing', angle: 180 },
  { key: 'garam_masala', label: 'Garam Masala', angle: 240 },
  { key: 'kasuri_methi', label: 'Kasuri Methi', angle: 300 },
];

const SIZE = 284;
const BOWL = 66;
const RADIUS = 96;

function Bowl({ bowlKey, label, angle }: { bowlKey: string; label: string; angle: number | null }) {
  const { byKey, pantry, assumedStaples, togglePantry, isVisible, showToast } = useApp();
  const ing = byKey.get(bowlKey);
  const on = !!ing && pantry.has(ing.id);
  const assumed = !!ing && assumedStaples.has(ing.id);
  const allowed = !!ing && isVisible(ing);
  const s = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    s.value = withTiming(on ? 1 : 0, { duration: motion.base, easing: easing.emphasized });
  }, [on, s]);
  const bowlStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + 0.04 * s.value }],
    backgroundColor: s.value > 0.5 ? colors.primaryContainer : colors.surfaceContainerHigh,
    borderColor: s.value > 0.5 ? colors.primary : colors.outlineVariant,
  }));
  const rad = angle === null ? 0 : (angle * Math.PI) / 180;
  const dist = angle === null ? 0 : RADIUS; // the centre bowl (Jeera) sits in the middle of the ring
  const cx = SIZE / 2 + dist * Math.sin(rad);
  const cy = SIZE / 2 - dist * Math.cos(rad);
  return (
    <View style={[styles.slot, { left: cx - BOWL / 2, top: cy - BOWL / 2 - 8 }]}>
      <M3Pressable
        disabled={!ing}
        borderless
        rippleColor={colors.primary}
        scaleTo={0.95}
        onPress={() => {
          if (!ing) return;
          if (!allowed) {
            haptic.warning();
            showToast(`${ing.display_name} is not allowed in the current dietary mode`);
            return;
          }
          togglePantry(ing.id);
        }}
        accessibilityRole="switch"
        accessibilityState={{ checked: on, disabled: !allowed }}
        accessibilityLabel={label}
        style={{ opacity: allowed ? 1 : 0.35, alignItems: 'center' }}
      >
        <Animated.View style={[styles.bowl, bowlStyle]}>
          {ing ? <IngredientIcon iconKey={ing.icon_key} size={36} /> : null}
          {on ? (
            <View style={styles.tick}>
              <MSIcon name="check" size={12} color="#fff" />
            </View>
          ) : assumed && allowed ? (
            <View style={styles.assumedDot} />
          ) : null}
        </Animated.View>
        <Txt variant="labelSmall" color={on ? colors.primary : colors.onSurfaceVariant} numberOfLines={1} style={{ marginTop: 3, width: 88, textAlign: 'center', fontSize: 10, letterSpacing: 0 }}>
          {label}
        </Txt>
      </M3Pressable>
    </View>
  );
}

/** 7-bowl circular masala dabba: tap a bowl to toggle that spice in your pantry. */
export function MasalaDabba() {
  const { byKey, pantry, isVisible, addToPantry, removeFromPantry } = useApp();
  const ids = BOWLS.map((b) => byKey.get(b.key)).filter((i): i is NonNullable<typeof i> => !!i && isVisible(i)).map((i) => i.id);
  const allOn = ids.length > 0 && ids.every((id) => pantry.has(id));
  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Txt variant="titleMedium">Masala Dabba</Txt>
          <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
            Tap a bowl to toggle the spice
          </Txt>
        </View>
        <M3Pressable
          rippleColor={colors.primary}
          onPress={() => {
            haptic.medium();
            if (allOn) removeFromPantry(ids);
            else addToPantry(ids);
          }}
          style={styles.allBtn}
          accessibilityRole="button"
        >
          <Txt variant="labelMedium" color={colors.primary}>
            {allOn ? 'Clear all' : 'Select all'}
          </Txt>
        </M3Pressable>
      </View>
      <View style={styles.dabba}>
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle cx={SIZE / 2} cy={SIZE / 2 - 8} r={SIZE / 2 - 6} fill={colors.surfaceContainerLow} stroke={colors.outlineVariant} strokeWidth={2} />
          <Circle cx={SIZE / 2} cy={SIZE / 2 - 8} r={SIZE / 2 - 16} fill="none" stroke={colors.outlineVariant} strokeWidth={1} strokeDasharray="3 5" />
        </Svg>
        {BOWLS.map((b) => (
          <Bowl key={b.key} bowlKey={b.key} label={b.label} angle={b.angle} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.surfaceContainerLowest, borderRadius: 24, borderWidth: 1, borderColor: colors.outlineVariant, padding: 16, alignItems: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', marginBottom: 6 },
  allBtn: { height: 32, borderRadius: 16, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: colors.primaryContainer },
  dabba: { width: SIZE, height: SIZE - 8 },
  slot: { position: 'absolute', width: BOWL, alignItems: 'center', overflow: 'visible' },
  bowl: { width: BOWL, height: BOWL, borderRadius: BOWL / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  assumedDot: { position: 'absolute', right: 2, top: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.outline, opacity: 0.6 },
  tick: { position: 'absolute', right: -2, top: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
