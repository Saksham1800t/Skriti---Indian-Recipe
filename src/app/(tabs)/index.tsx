import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { AppBar } from '@/components/shared/AppBar';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { M3SegmentedBtn } from '@/components/m3/M3SegmentedBtn';
import { MasalaDabba } from '@/components/pantry/MasalaDabba';
import { OdometerCounter } from '@/components/pantry/OdometerCounter';
import type { Ingredient } from '@/db/types';
import { PRESETS, useApp, type PresetKey } from '@/state/AppStore';
import { usePantryInsights } from '@/state/useRecipeFeed';
import { colors, fonts } from '@/theme/m3Tokens';
import { suggestIngredients } from '@/utils/matchText';
import { haptic } from '@/utils/haptics';

const CATEGORY_ORDER = ['Dairy & Paneer', 'Vegetables', 'Aromatics & Roots', 'Spices & Sauces', 'Grains & Fasting', 'Lentils & Pulses', 'Fruits & Nuts', 'Baking & Sweet', 'Meat, Fish & Eggs'];
const COLLAPSED_COUNT = 14;

type Mode = 'include' | 'exclude';

export default function PantryScreen() {
  const app = useApp();
  const { ingredients, popularity, pantry, expiring, excluded, isVisible, togglePantry, toggleExcluded, toggleExpiring, clearPantry, applyPreset, aliasIndex, addToPantry, setVoiceOpen, byId, defaultDiet, jainMode, vratMode } = app;
  const { counts } = usePantryInsights();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('include');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const visibleIngredients = useMemo(
    () =>
      ingredients.filter((i) => {
        if (i.is_pantry_staple) return false;
        if (!isVisible(i)) return false;
        if (i.category === 'Meat, Fish & Eggs') {
          if (defaultDiet === 'veg') return false;
          if (defaultDiet === 'veg_egg' && i.canonical_name !== 'egg') return false;
        }
        return true;
      }),
    [defaultDiet, ingredients, isVisible],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, Ingredient[]>();
    for (const ing of visibleIngredients) {
      const list = map.get(ing.category) ?? [];
      list.push(ing);
      map.set(ing.category, list);
    }
    for (const list of map.values()) list.sort((a, b) => (popularity.get(b.id) ?? 0) - (popularity.get(a.id) ?? 0));
    return CATEGORY_ORDER.filter((c) => map.has(c)).map((c) => ({ category: c, items: map.get(c) as Ingredient[] }));
  }, [popularity, visibleIngredients]);

  const matches = useMemo(() => {
    const q = query.trim();
    if (q.length < 2) return [];
    const ids = suggestIngredients(q, aliasIndex, 24);
    const list = ids.map((id) => byId.get(id)).filter((i): i is Ingredient => !!i && isVisible(i) && !i.is_pantry_staple);
    // direct display-name contains hits first
    const ql = q.toLowerCase();
    const direct = visibleIngredients.filter((i) => i.display_name.toLowerCase().includes(ql));
    return [...new Map([...direct, ...list].map((i) => [i.id, i])).values()].slice(0, 20);
  }, [aliasIndex, byId, isVisible, query, visibleIngredients]);

  const tap = (ing: Ingredient) => (mode === 'include' ? togglePantry(ing.id) : toggleExcluded(ing.id));
  const selectedList = [...pantry].map((id) => byId.get(id)).filter((i): i is Ingredient => !!i);

  const chipFor = (ing: Ingredient, i: number) => {
    const isExc = excluded.has(ing.id);
    const selected = mode === 'include' ? pantry.has(ing.id) : isExc;
    return (
      <Animated.View key={ing.id} entering={ZoomIn.delay(Math.min(i, 10) * 18).duration(220)} exiting={ZoomOut.duration(160)} layout={LinearTransition.springify().damping(18)}>
        <M3FilterChip
          label={ing.display_name}
          selected={selected}
          variant={mode === 'exclude' || isExc ? 'error' : 'default'}
          leading={<IngredientIcon iconKey={ing.icon_key} size={18} opacity={isExc && mode === 'include' ? 0.4 : 1} />}
          onPress={() => tap(ing)}
        />
      </Animated.View>
    );
  };

  const submitSearch = () => {
    if (matches.length) {
      if (mode === 'include') addToPantry([matches[0].id]);
      else toggleExcluded(matches[0].id);
      setQuery('');
      haptic.success();
    }
  };

  return (
    <View style={styles.screen}>
      <AppBar />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* 56dp pill search + mic */}
        <View style={styles.search}>
          <MSIcon name="search" size={24} color={colors.onSurfaceVariant} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submitSearch}
            placeholder="Search ingredients: paneer, jeera, aloo..."
            placeholderTextColor={colors.outline}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            accessibilityLabel="Search ingredients"
          />
          {query ? (
            <M3Pressable borderless onPress={() => setQuery('')} style={styles.micBtn} accessibilityLabel="Clear search" rippleColor={colors.onSurface}>
              <MSIcon name="close" size={22} color={colors.onSurfaceVariant} />
            </M3Pressable>
          ) : null}
          <M3Pressable borderless onPress={() => setVoiceOpen(true)} style={[styles.micBtn, { backgroundColor: colors.primaryContainer }]} accessibilityLabel="Add ingredients by voice" rippleColor={colors.primary}>
            <MSIcon name="mic" size={22} color={colors.onPrimaryContainer} filled />
          </M3Pressable>
        </View>

        {matches.length > 0 && (
          <Animated.View entering={FadeIn.duration(160)} style={styles.suggest}>
            <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>
              MATCHES - tap to {mode === 'include' ? 'add' : 'exclude'}
            </Txt>
            <View style={styles.chips}>{matches.map(chipFor)}</View>
          </Animated.View>
        )}

        {/* quick kitchen profiles */}
        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          QUICK KITCHEN PROFILES
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presets}>
          {(Object.keys(PRESETS) as PresetKey[]).map((k) => (
            <M3Pressable key={k} onPress={() => applyPreset(k)} rippleColor={colors.onSecondaryContainer} style={styles.preset} accessibilityRole="button" accessibilityLabel={PRESETS[k].label}>
              <View style={styles.presetInner}>
                <MSIcon name={PRESETS[k].icon} size={20} color={colors.onSecondaryContainer} filled />
                <Txt variant="labelLarge" color={colors.onSecondaryContainer}>
                  {PRESETS[k].label}
                </Txt>
              </View>
            </M3Pressable>
          ))}
        </ScrollView>

        {/* In Your Kitchen */}
        <View style={styles.kitchen}>
          <View style={styles.kitchenHead}>
            <View style={{ flex: 1 }}>
              <Txt variant="titleMedium">In your kitchen</Txt>
              <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
                {pantry.size} item{pantry.size === 1 ? '' : 's'}
                {expiring.size ? ` • ${expiring.size} use-soon` : ''}
              </Txt>
            </View>
            {pantry.size > 0 && (
              <M3Pressable onPress={clearPantry} style={styles.clear} rippleColor={colors.primary} accessibilityLabel="Clear pantry">
                <Txt variant="labelMedium" color={colors.primary}>
                  Clear all
                </Txt>
              </M3Pressable>
            )}
          </View>
          <View style={styles.odoRow}>
            <OdometerCounter value={counts.ready} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt variant="titleSmall">dishes ready to cook</Txt>
              <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
                {pantry.size === 0 ? 'Add ingredients to see what you can make' : `+${counts.almost} more need just 1-2 items`}
              </Txt>
            </View>
          </View>
          {selectedList.length > 0 ? (
            <Animated.View style={styles.chips} layout={LinearTransition.springify().damping(18)}>
              {selectedList.map((ing) => (
                <Animated.View key={ing.id} entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(160)} layout={LinearTransition.springify().damping(18)}>
                  <M3FilterChip
                    label={ing.display_name}
                    selected
                    leading={<IngredientIcon iconKey={ing.icon_key} size={18} />}
                    onPress={() => togglePantry(ing.id)}
                    trailing={
                      <M3Pressable
                        borderless
                        onPress={() => toggleExpiring(ing.id)}
                        style={[styles.expBtn, expiring.has(ing.id) && { backgroundColor: colors.primary }]}
                        accessibilityLabel={expiring.has(ing.id) ? `${ing.display_name} is marked use-soon` : `Mark ${ing.display_name} as use-soon`}
                        rippleColor={colors.primary}
                      >
                        <MSIcon name="schedule" size={16} color={expiring.has(ing.id) ? colors.onPrimary : colors.onSecondaryContainer} filled={expiring.has(ing.id)} />
                      </M3Pressable>
                    }
                  />
                </Animated.View>
              ))}
            </Animated.View>
          ) : (
            <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
              Your basket is empty. Tap ingredients below, try a profile, or use the mic. Tap the clock on a chip to mark it "use soon".
            </Txt>
          )}
        </View>

        <View style={{ marginTop: 16 }}>
          <MasalaDabba />
        </View>

        {/* include / exclude */}
        <View style={{ marginTop: 20 }}>
          <M3SegmentedBtn<Mode>
            options={[
              { value: 'include', label: 'Include in pantry', icon: 'add' },
              { value: 'exclude', label: 'Exclude / dislike', icon: 'block' },
            ]}
            value={mode}
            onChange={setMode}
            tone={mode === 'exclude' ? 'error' : 'default'}
          />
          <Txt variant="bodySmall" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>
            {mode === 'include' ? 'Tap what you have.' : `Tap what you never want to see - recipes containing it are hidden${excluded.size ? ` (${excluded.size} excluded)` : ''}.`}
            {jainMode || vratMode ? ' Forbidden ingredients are hidden by your dietary mode.' : ''}
          </Txt>
        </View>

        {grouped.map(({ category, items }) => {
          const open = expanded.has(category);
          const shown = open ? items : items.slice(0, COLLAPSED_COUNT);
          const extra = open ? [] : items.slice(COLLAPSED_COUNT).filter((i) => (mode === 'include' ? pantry.has(i.id) : excluded.has(i.id)));
          const list = [...shown, ...extra];
          return (
            <Animated.View key={category} layout={LinearTransition.springify().damping(20)} style={{ marginTop: 20 }}>
              <View style={styles.catHead}>
                <Txt variant="titleSmall">{category}</Txt>
                <Txt variant="labelSmall" color={colors.outline}>
                  {items.length}
                </Txt>
              </View>
              <Animated.View style={styles.chips} layout={LinearTransition.springify().damping(20)}>
                {list.map(chipFor)}
              </Animated.View>
              {items.length > COLLAPSED_COUNT && (
                <M3Pressable
                  onPress={() =>
                    setExpanded((prev) => {
                      const n = new Set(prev);
                      if (n.has(category)) n.delete(category);
                      else n.add(category);
                      return n;
                    })
                  }
                  style={styles.more}
                  rippleColor={colors.primary}
                >
                  <Txt variant="labelMedium" color={colors.primary}>
                    {open ? 'Show fewer' : `Show all ${items.length}`}
                  </Txt>
                  <MSIcon name={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={18} color={colors.primary} />
                </M3Pressable>
              )}
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  search: { flexDirection: 'row', alignItems: 'center', height: 56, borderRadius: 28, backgroundColor: colors.surfaceContainerHigh, paddingLeft: 16, paddingRight: 8, gap: 10 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface, paddingVertical: 0 },
  micBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  suggest: { marginTop: 12, padding: 14, borderRadius: 20, backgroundColor: colors.surfaceContainerLow },
  label: { marginTop: 18, marginBottom: 8 },
  presets: { gap: 8, paddingRight: 8 },
  preset: { height: 40, borderRadius: 20, backgroundColor: colors.secondaryContainer },
  presetInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  kitchen: { marginTop: 18, padding: 16, borderRadius: 24, backgroundColor: colors.surfaceContainerLowest, borderWidth: 1, borderColor: colors.outlineVariant, gap: 12 },
  kitchenHead: { flexDirection: 'row', alignItems: 'center' },
  clear: { height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center' },
  odoRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 18, backgroundColor: colors.primaryContainer + '66' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  expBtn: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginLeft: 2 },
  catHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  more: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, height: 32, paddingHorizontal: 10, borderRadius: 16, marginTop: 8 },
});
