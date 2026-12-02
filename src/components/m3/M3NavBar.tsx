import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { M3Pressable } from './M3Pressable';
import { MSIconMorph } from '@/components/shared/MSIcon';
import { colors, easing, motion, type as ty } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';

/** Route name -> label + Material Symbol. */
const TABS: Record<string, { label: string; icon: string }> = {
  index: { label: 'Pantry', icon: 'kitchen' },
  recipes: { label: 'Recipes', icon: 'menu_book_2' },
  grocery: { label: 'Grocery', icon: 'shopping_bag' },
  saved: { label: 'Saved', icon: 'bookmark' },
  settings: { label: 'Settings', icon: 'tune' },
};

function NavItem({ focused, label, icon, onPress, onLongPress }: { focused: boolean; label: string; icon: string; onPress: () => void; onLongPress: () => void }) {
  const active = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    active.value = withTiming(focused ? 1 : 0, { duration: motion.slow, easing: easing.emphasizedDecelerate });
  }, [focused, active]);

  // The 64x32dp indicator pill expands from the centre (scaleX 0.35 -> 1) when a tab activates.
  const pill = useAnimatedStyle(() => ({
    transform: [{ scaleX: 0.35 + 0.65 * Math.min(1, Math.max(0, active.value)) }],
    backgroundColor: interpolateColor(Math.min(1, Math.max(0, active.value)), [0, 1], ['rgba(255,219,207,0)', colors.secondaryContainer]),
  }));
  const iconLift = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.04 * Math.min(1, Math.max(0, active.value)) }] }));

  return (
    <M3Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      rippleColor={colors.onSecondaryContainer}
      scaleTo={0.94}
      style={styles.item}
    >
      <View style={styles.pillWrap}>
        <Animated.View style={[styles.pill, pill]} />
        <Animated.View style={iconLift}>
          <MSIconMorph name={icon} size={24} fill={focused} color={focused ? colors.onSecondaryContainer : colors.onSurfaceVariant} />
        </Animated.View>
      </View>
      <Text style={[ty.labelMedium, { color: focused ? colors.onSurface : colors.onSurfaceVariant, fontFamily: focused ? 'PlusJakartaSans_700Bold' : 'PlusJakartaSans_600SemiBold' }]}>
        {label}
      </Text>
    </M3Pressable>
  );
}

/** M3 navigation bar: 80dp, expanding 64x32dp active pill and an icon that morphs FILL 0 to FILL 1. */
export function M3NavBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, index) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === index;
        return (
          <NavItem
            key={route.key}
            focused={focused}
            label={meta.label}
            icon={meta.icon}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptic.tick();
                navigateToTab(route.key);
              }
            }}
            onLongPress={() => {
              emitter.emit({ type: 'tabLongPress', target: route.key });
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    minHeight: 80,
    paddingTop: 12,
    backgroundColor: colors.surfaceContainer,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  item: { flex: 1, alignItems: 'center', gap: 4, borderRadius: 16, backgroundColor: 'transparent' },
  pillWrap: { width: 64, height: 32, alignItems: 'center', justifyContent: 'center' },
  pill: { ...StyleSheet.absoluteFill, borderRadius: 16 },
});
