import React, { useEffect, useState } from 'react';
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

/**
 * Geometry is defined on a 300 x 300 design square and scaled to the width the card actually has, so the
 * tin can never be wider than its card. Every bowl, ring and label stays inside the circle:
 *   outer ring r = 146 | bowl ring R = 88 | bowl d = 56 | label under each bowl (14dp)
 */
const BASE = 300;
const BOWL = 56;
const RING = 88;
const LABEL_H = 16;

function Bowl({ bowlKey, label, angle, k }: { bowlKey: string; label: string; angle: number | null; k: number }) {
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
    backgroundColor: s.value > 0.5 ? colors.primaryContainer : colors.surfaceContainerHigh,
    borderColor: s.value > 0.5 ? colors.primary : colors.outlineVariant,
  }));

  const rad = angle === null ? 0 : (angle * Math.PI) / 180;
  const dist = angle === null ? 0 : RING;
  // centre of the bowl on the design square, then scaled; the label hangs below the bowl
  const cx = (BASE / 2 + dist * Math.sin(rad)) * k;
  const cy = (BASE / 2 - dist * Math.cos(rad) - LABEL_H / 2) * k;
  const d = BOWL * k;
  const slotW = 78 * k;

  return (
    <View style={[styles.slot, { left: cx - slotW / 2, top: cy - d / 2, width: slotW }]}>
      <M3Pressable
        disabled={!ing}
        borderless
        rippleColor={colors.primary}
        scaleTo={0.96}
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
        <Animated.View style={[styles.bowl, { width: d, height: d, borderRadius: d / 2 }, bowlStyle]}>
          {ing ? <IngredientIcon iconKey={ing.icon_key} size={Math.round(34 * k)} /> : null}
          {on ? (
            <View style={[styles.tick, { width: 18 * k, height: 18 * k, borderRadius: 9 * k, right: -2 * k, top: -2 * k }]}>
              <MSIcon name="check" size={Math.round(11 * k)} color="#fff" />
            </View>
          ) : assumed && allowed ? (
            <View style={[styles.assumedDot, { right: 3 * k, top: 3 * k }]} />
          ) : null}
        </Animated.View>
        <Txt variant="labelSmall" color={on ? colors.primary : colors.onSurfaceVariant} numberOfLines={1} style={{ marginTop: 2, width: slotW, textAlign: 'center', fontSize: 10, letterSpacing: 0 }}>
          {label}
        </Txt>
      </M3Pressable>
    </View>
  );
}

/** 7-bowl circular masala dabba: tap a bowl to toggle that spice in your pantry. */
export function MasalaDabba() {
  const { byKey, pantry, isVisible, addToPantry, removeFromPantry } = useApp();
  const [avail, setAvail] = useState(BASE);
  const ids = BOWLS.map((b) => byKey.get(b.key)).filter((i): i is NonNullable<typeof i> => !!i && isVisible(i)).map((i) => i.id);
  const allOn = ids.length > 0 && ids.every((id) => pantry.has(id));

  const size = Math.round(Math.min(BASE, Math.max(240, avail)));
  const k = size / BASE;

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

      {/* measured wrapper: the tin is sized from the width the card really has */}
      <View style={styles.measure} onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
        <View style={{ width: size, height: size }}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
            <Circle cx={size / 2} cy={size / 2} r={size / 2 - 3} fill={colors.surfaceContainerLow} stroke={colors.outlineVariant} strokeWidth={2} />
            <Circle cx={size / 2} cy={size / 2} r={size / 2 - 3 - 12 * k} fill="none" stroke={colors.outlineVariant} strokeWidth={1} strokeDasharray="3 5" />
          </Svg>
          {BOWLS.map((b) => (
            <Bowl key={b.key} bowlKey={b.key} label={b.label} angle={b.angle} k={k} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.surfaceContainerLowest, borderRadius: 24, borderWidth: 1, borderColor: colors.outlineVariant, padding: 16 },
  headRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  allBtn: { height: 32, borderRadius: 16, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: colors.primaryContainer },
  measure: { alignSelf: 'stretch', alignItems: 'center' },
  slot: { position: 'absolute', alignItems: 'center' },
  bowl: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  assumedDot: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.outline, opacity: 0.6 },
  tick: { position: 'absolute', backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
