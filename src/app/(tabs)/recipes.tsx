import React, { useCallback, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { AppBar } from '@/components/shared/AppBar';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { RecipeCard } from '@/components/recipes/RecipeCard';
import type { ApplianceTag, MissingFilter } from '@/db/types';
import { useApp } from '@/state/AppStore';
import { usePantryInsights, useRecipeFeed } from '@/state/useRecipeFeed';
import { colors, fonts } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';
import { CUISINE_FILTERS, cuisineLabel } from '@/utils/recipeArt';

type ApplianceChip = Extract<ApplianceTag, 'no-oven' | 'one-pot' | 'tiffin'>;

export default function RecipesScreen() {
  const { pantry, addToPantry, openRecipe, setDeckOpen, jainMode, vratMode, showToast } = useApp();
  const { unlock } = usePantryInsights();
  const [missing, setMissing] = useState<MissingFilter>('all');
  const [appliance, setAppliance] = useState<ApplianceChip | null>(null);
  const [under15, setUnder15] = useState(false);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(60);

  const { rows, loading, ms } = useRecipeFeed({ missing, appliance, maxMinutes: under15 ? 15 : null, cuisine, search, limit });
  const loadMore = useCallback(() => setLimit((l) => (rows.length >= l ? l + 60 : l)), [rows.length]);
  const hasPantry = pantry.size > 0;

  const resetPaging = <T,>(set: (v: T) => void) => (v: T) => {
    setLimit(60);
    set(v);
  };

  return (
    <View style={styles.screen}>
      <AppBar />
      <FlatList
        data={rows}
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
          <View style={{ gap: 12, marginBottom: 12 }}>
            <View style={styles.searchRow}>
              <View style={styles.search}>
                <MSIcon name="search" size={22} color={colors.onSurfaceVariant} />
                <TextInput
                  value={search}
                  onChangeText={resetPaging(setSearch)}
                  placeholder="Search dishes: biryani, dhokla, pasta..."
                  placeholderTextColor={colors.outline}
                  style={styles.searchInput}
                  autoCorrect={false}
                  returnKeyType="search"
                  accessibilityLabel="Search recipes"
                />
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

            {/* high-leverage "+1 ingredient" banner */}
            {unlock && (
              <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} style={styles.banner}>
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

            {/* readiness + appliance + time filters */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {hasPantry && (
                <>
                  <M3FilterChip label="Ready now (0 missing)" selected={missing === '0'} variant="jain" onPress={() => resetPaging(setMissing)(missing === '0' ? 'all' : '0')} />
                  <M3FilterChip label="1-2 missing" selected={missing === '1-2'} onPress={() => resetPaging(setMissing)(missing === '1-2' ? 'all' : '1-2')} />
                </>
              )}
              <M3FilterChip label="No oven" selected={appliance === 'no-oven'} onPress={() => resetPaging(setAppliance)(appliance === 'no-oven' ? null : 'no-oven')} />
              <M3FilterChip label="One-pot" selected={appliance === 'one-pot'} onPress={() => resetPaging(setAppliance)(appliance === 'one-pot' ? null : 'one-pot')} />
              <M3FilterChip label="Under 15m" selected={under15} onPress={() => resetPaging(setUnder15)(!under15)} />
              <M3FilterChip label="Tiffin friendly" selected={appliance === 'tiffin'} onPress={() => resetPaging(setAppliance)(appliance === 'tiffin' ? null : 'tiffin')} />
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <M3FilterChip label="All cuisines" selected={cuisine === null} onPress={() => resetPaging(setCuisine)(null)} compact />
              {CUISINE_FILTERS.map((c) => (
                <M3FilterChip key={c} label={cuisineLabel(c)} selected={cuisine === c} onPress={() => resetPaging(setCuisine)(cuisine === c ? null : c)} compact />
              ))}
            </ScrollView>
            <Txt variant="labelSmall" color={colors.outline}>
              {loading ? 'Searching offline database...' : `${rows.length}${rows.length >= limit ? '+' : ''} dishes • ${ms} ms • all on-device`}
              {jainMode ? ' • Jain only' : ''}
              {vratMode ? ' • Vrat only' : ''}
            </Txt>
          </View>
        }
        ListEmptyComponent={
          loading ? undefined : (
            <View style={styles.empty}>
              <MSIcon name="search" size={48} color={colors.outline} />
              <Txt variant="titleMedium" style={{ marginTop: 8 }}>
                No dishes match
              </Txt>
              <Txt variant="bodyMedium" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
                Try removing a filter, or add more ingredients in the Pantry tab.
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
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 26, backgroundColor: colors.surfaceContainerHigh, paddingHorizontal: 16 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface, paddingVertical: 0 },
  deckBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 24, backgroundColor: colors.tertiaryContainer },
  bannerIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.primary },
  chipRow: { gap: 8, paddingRight: 8 },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
});
