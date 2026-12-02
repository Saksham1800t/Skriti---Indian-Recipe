import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { AppBar } from '@/components/shared/AppBar';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { CourseStrip, COURSES } from '@/components/recipes/CourseStrip';
import { RecipeCard } from '@/components/recipes/RecipeCard';
import { RecipeTile, TileSkeleton } from '@/components/recipes/RecipeTile';
import type { ApplianceTag, MissingFilter, RankFilters } from '@/db/types';
import { useApp } from '@/state/AppStore';
import { usePantryInsights, useRecipeFeed } from '@/state/useRecipeFeed';
import { colors, fonts, motion } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';
import { CUISINE_FILTERS, cuisineLabel } from '@/utils/recipeArt';

type ApplianceChip = Extract<ApplianceTag, 'no-oven' | 'one-pot' | 'tiffin'>;

interface Ctx {
  hasPantry: boolean;
  hasExpiring: boolean;
  jain: boolean;
  vrat: boolean;
}

interface SectionDef {
  key: string;
  title: string;
  subtitle: string;
  icon: string;
  overrides: Partial<RankFilters>;
  show: (c: Ctx) => boolean;
}

/** Home rows. Each is its own deterministic query; rows with no results (for the chosen course) disappear. */
const SECTIONS: SectionDef[] = [
  { key: 'cook_now', title: 'Cook now', subtitle: 'You have everything', icon: 'check_circle', overrides: { missing: '0' }, show: (c) => c.hasPantry },
  { key: 'almost', title: 'Almost there', subtitle: 'Missing just 1-2 items', icon: 'add_shopping_cart', overrides: { missing: '1-2' }, show: (c) => c.hasPantry },
  { key: 'use_it_up', title: 'Use it up', subtitle: 'Uses your "use soon" items', icon: 'schedule', overrides: { expiringOnly: true }, show: (c) => c.hasExpiring },
  { key: 'quick', title: 'Under 15 minutes', subtitle: 'Fast and easy', icon: 'bolt', overrides: { maxMinutes: 15 }, show: () => true },
  { key: 'one_pot', title: 'One-pot meals', subtitle: 'Fewer dishes to wash', icon: 'soup_kitchen', overrides: { appliance: 'one-pot' }, show: () => true },
  { key: 'tiffin', title: 'Tiffin box', subtitle: 'Travels well', icon: 'lunch_dining', overrides: { appliance: 'tiffin' }, show: () => true },
  { key: 'jain', title: 'Jain-friendly', subtitle: 'No roots or alliums', icon: 'eco', overrides: { jain: true }, show: (c) => !c.jain },
  { key: 'vrat', title: 'Vrat & fasting', subtitle: 'Navratri-safe dishes', icon: 'celebration', overrides: { vrat: true }, show: (c) => !c.vrat },
  { key: 'north', title: 'North Indian', subtitle: 'Punjabi, Awadhi, Mughlai...', icon: 'skillet', overrides: { cuisine: 'North Indian' }, show: () => true },
  { key: 'south', title: 'South Indian', subtitle: 'Dosa, sambar, coconut curries', icon: 'rice_bowl', overrides: { cuisine: 'South Indian' }, show: () => true },
  { key: 'chinese', title: 'Indo-Chinese', subtitle: 'Noodles, manchurian, fried rice', icon: 'takeout_dining', overrides: { cuisine: 'Indo-Chinese' }, show: () => true },
  { key: 'all', title: 'Everything', subtitle: 'The full collection', icon: 'menu_book_2', overrides: {}, show: () => true },
];

const KEEP_IN_LIST = ['jain', 'vrat', 'expiringOnly'] as const;

function SectionRow({ def, course, onSeeAll, onOpen }: { def: SectionDef; course: string | null; onSeeAll: () => void; onOpen: (id: number) => void }) {
  const { rows, loading } = useRecipeFeed({ ...def.overrides, course, limit: 10 });
  if (!loading && rows.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionIcon}>
          <MSIcon name={def.icon} size={20} color={colors.onPrimaryContainer} filled />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="titleMedium">{def.title}</Txt>
          <Txt variant="labelSmall" color={colors.onSurfaceVariant}>
            {def.subtitle}
          </Txt>
        </View>
        <M3Pressable onPress={onSeeAll} rippleColor={colors.primary} style={styles.seeAll} accessibilityRole="button" accessibilityLabel={`See all: ${def.title}`}>
          <Txt variant="labelLarge" color={colors.primary}>
            See all
          </Txt>
          <MSIcon name="arrow_forward" size={16} color={colors.primary} />
        </M3Pressable>
      </View>
      <FlatList
        horizontal
        data={rows}
        keyExtractor={(r) => String(r.id)}
        renderItem={({ item }) => <RecipeTile recipe={item} onPress={() => onOpen(item.id)} />}
        ListEmptyComponent={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TileSkeleton />
            <TileSkeleton />
          </View>
        }
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rowContent}
        ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
        initialNumToRender={3}
      />
    </View>
  );
}

export default function RecipesScreen() {
  const { pantry, expiring, addToPantry, openRecipe, setDeckOpen, jainMode, vratMode, showToast } = useApp();
  const { unlock } = usePantryInsights();
  const [course, setCourse] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [spec, setSpec] = useState<SectionDef | null>(null);
  // full-list filters (seeded from the row you opened with "See all")
  const [missing, setMissing] = useState<MissingFilter>('all');
  const [appliance, setAppliance] = useState<ApplianceChip | null>(null);
  const [under15, setUnder15] = useState(false);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [limit, setLimit] = useState(60);

  const inList = !!spec || search.trim().length > 0;
  const hasPantry = pantry.size > 0;
  const ctx: Ctx = { hasPantry, hasExpiring: expiring.size > 0, jain: jainMode, vrat: vratMode };
  const defs = useMemo(() => SECTIONS.filter((s) => s.show(ctx)), [ctx.hasPantry, ctx.hasExpiring, ctx.jain, ctx.vrat]); // eslint-disable-line react-hooks/exhaustive-deps

  const extra = useMemo(() => {
    const o: Partial<RankFilters> = {};
    if (spec) for (const k of KEEP_IN_LIST) if (spec.overrides[k] !== undefined) (o as Record<string, unknown>)[k] = spec.overrides[k];
    return o;
  }, [spec]);

  const list = useRecipeFeed({ ...extra, missing, appliance, maxMinutes: under15 ? 15 : null, cuisine, course, search, limit }, inList);
  const loadMore = useCallback(() => setLimit((l) => (list.rows.length >= l ? l + 60 : l)), [list.rows.length]);

  const openSection = (def: SectionDef) => {
    haptic.tap();
    setMissing((def.overrides.missing as MissingFilter) ?? 'all');
    setAppliance((def.overrides.appliance as ApplianceChip) ?? null);
    setUnder15(def.overrides.maxMinutes === 15);
    setCuisine(def.overrides.cuisine ?? null);
    setLimit(60);
    setSpec(def);
  };
  const closeList = () => {
    setSpec(null);
    setSearch('');
    setMissing('all');
    setAppliance(null);
    setUnder15(false);
    setCuisine(null);
    setLimit(60);
  };
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    setLimit(60);
    set(v);
  };

  const courseLabel = COURSES.find((c) => c.value === course)?.label;

  const controls = (
    <View style={{ gap: 12, marginBottom: 8 }}>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <MSIcon name="search" size={22} color={colors.onSurfaceVariant} />
          <TextInput
            value={search}
            onChangeText={reset(setSearch)}
            placeholder="Search dishes: biryani, dhokla, pasta..."
            placeholderTextColor={colors.outline}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search recipes"
          />
          {search ? (
            <M3Pressable borderless onPress={() => setSearch('')} style={styles.clearSearch} accessibilityLabel="Clear search" rippleColor={colors.onSurface}>
              <MSIcon name="close" size={20} color={colors.onSurfaceVariant} />
            </M3Pressable>
          ) : null}
        </View>
        <M3Pressable
          onPress={() => {
            haptic.medium();
            setDeckOpen(true);
          }}
          rippleColor={colors.onPrimaryContainer}
          style={styles.deckBtn}
          accessibilityRole="button"
          accessibilityLabel="Open swipe deck"
        >
          <MSIcon name="style" size={22} color={colors.onPrimaryContainer} filled />
        </M3Pressable>
      </View>

      <CourseStrip value={course} onChange={reset(setCourse)} />

      {unlock && (
        <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={styles.banner}>
          <View style={styles.bannerIcon}>
            <IngredientIcon iconKey={unlock.ingredient.icon_key} size={28} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="titleSmall" color={colors.onTertiaryContainer}>
              Add {unlock.ingredient.display_name} to unlock +{unlock.unlocks} ready dish{unlock.unlocks > 1 ? 'es' : ''}
            </Txt>
            <Txt variant="bodySmall" color={colors.onTertiaryContainer} style={{ opacity: 0.8 }}>
              One ingredient away from {jainMode ? 'Jain-safe ' : vratMode ? 'vrat-safe ' : ''}dishes you can cook.
            </Txt>
          </View>
          <M3Pressable
            onPress={() => {
              addToPantry([unlock.ingredient.id]);
              haptic.success();
              showToast(`${unlock.ingredient.display_name} added to your pantry`);
            }}
            style={styles.addBtn}
            rippleColor="#fff"
            accessibilityRole="button"
            accessibilityLabel={`Add ${unlock.ingredient.display_name}`}
          >
            <MSIcon name="add" size={18} color={colors.onPrimary} />
            <Txt variant="labelLarge" color={colors.onPrimary}>
              Add
            </Txt>
          </M3Pressable>
        </Animated.View>
      )}
    </View>
  );

  if (!inList) {
    return (
      <View style={styles.screen}>
        <AppBar />
        <FlatList
          data={defs}
          // rows read `course` through the renderItem closure; FlatList only re-renders cells when data/extraData change
          extraData={course}
          keyExtractor={(d) => d.key}
          renderItem={({ item }) => <SectionRow def={item} course={course} onSeeAll={() => openSection(item)} onOpen={openRecipe} />}
          ListHeaderComponent={controls}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={3}
          windowSize={5}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  }

  const title = spec ? spec.title : 'Search results';
  return (
    <View style={styles.screen}>
      <AppBar />
      <FlatList
        data={list.rows}
        keyExtractor={(r) => String(r.id)}
        renderItem={({ item, index }) => <RecipeCard recipe={item} index={index} onPress={() => openRecipe(item.id)} />}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        initialNumToRender={8}
        windowSize={9}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            {controls}
            <View style={styles.listHead}>
              <M3Pressable borderless onPress={closeList} style={styles.back} accessibilityRole="button" accessibilityLabel="Back to sections" rippleColor={colors.onSurface}>
                <MSIcon name="arrow_back" size={24} />
              </M3Pressable>
              <View style={{ flex: 1 }}>
                <Txt variant="titleLarge">{title}</Txt>
                <Txt variant="labelSmall" color={colors.outline}>
                  {list.loading ? 'Searching offline database...' : `${list.rows.length}${list.rows.length >= limit ? '+' : ''} dishes${courseLabel && course ? ` • ${courseLabel}` : ''} • ${list.ms} ms • on-device`}
                </Txt>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {hasPantry && (
                <>
                  <M3FilterChip label="Ready now (0 missing)" selected={missing === '0'} variant="jain" onPress={() => reset(setMissing)(missing === '0' ? 'all' : '0')} />
                  <M3FilterChip label="1-2 missing" selected={missing === '1-2'} onPress={() => reset(setMissing)(missing === '1-2' ? 'all' : '1-2')} />
                </>
              )}
              <M3FilterChip label="No oven" selected={appliance === 'no-oven'} onPress={() => reset(setAppliance)(appliance === 'no-oven' ? null : 'no-oven')} />
              <M3FilterChip label="One-pot" selected={appliance === 'one-pot'} onPress={() => reset(setAppliance)(appliance === 'one-pot' ? null : 'one-pot')} />
              <M3FilterChip label="Under 15m" selected={under15} onPress={() => reset(setUnder15)(!under15)} />
              <M3FilterChip label="Tiffin friendly" selected={appliance === 'tiffin'} onPress={() => reset(setAppliance)(appliance === 'tiffin' ? null : 'tiffin')} />
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, { marginTop: 8, marginBottom: 12 }]}>
              <M3FilterChip label="All cuisines" selected={cuisine === null} onPress={() => reset(setCuisine)(null)} compact />
              {CUISINE_FILTERS.map((c) => (
                <M3FilterChip key={c} label={cuisineLabel(c)} selected={cuisine === c} onPress={() => reset(setCuisine)(cuisine === c ? null : c)} compact />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          list.loading ? undefined : (
            <View style={styles.empty}>
              <MSIcon name="search" size={48} color={colors.outline} />
              <Txt variant="titleMedium" style={{ marginTop: 8 }}>
                No dishes match
              </Txt>
              <Txt variant="bodyMedium" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
                Try removing a filter or choosing another course.
              </Txt>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingBottom: 130, paddingTop: 4 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 26, backgroundColor: colors.surfaceContainerHigh, paddingLeft: 16, paddingRight: 8 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface, paddingVertical: 0 },
  clearSearch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  deckBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 24, backgroundColor: colors.tertiaryContainer },
  bannerIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.primary },
  chipRow: { gap: 8, paddingRight: 8 },
  section: { marginTop: 14 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  sectionIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 12, borderRadius: 18 },
  rowContent: { paddingRight: 16 },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, marginTop: 4 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
});
