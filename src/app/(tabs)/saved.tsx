import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AppBar } from '@/components/shared/AppBar';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { OdometerCounter } from '@/components/pantry/OdometerCounter';
import { CustomRecipeSheet } from '@/components/recipes/CustomRecipeSheet';
import { RecipeCard } from '@/components/recipes/RecipeCard';
import { getRankedByIds } from '@/db/queries';
import type { JournalRow, RankedRecipe } from '@/db/types';
import { journalTotals, loadJournal, setSavedFolder } from '@/db/userStore';
import { useApp } from '@/state/AppStore';
import { colors, fonts } from '@/theme/m3Tokens';
import { formatINR, relativeDay } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { PASSPORT_REGIONS, cuisineLabel, recipeArt } from '@/utils/recipeArt';

const FOLDERS = ['All Saved', 'Quick Dinners', 'Guest Menu', 'Family Originals'];

function Stat({ icon, value, label, money }: { icon: string; value: number; label: string; money?: boolean }) {
  return (
    <View style={styles.stat}>
      <MSIcon name={icon} size={22} color={colors.primary} filled />
      {money ? (
        <Txt variant="headlineSmall" color={colors.primary}>
          {formatINR(value)}
        </Txt>
      ) : (
        <OdometerCounter value={value} height={34} textStyle={{ fontSize: 28 }} />
      )}
      <Txt variant="labelSmall" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>
        {label}
      </Txt>
    </View>
  );
}

export default function SavedScreen() {
  const db = useSQLiteContext();
  const { saved, version, bump, baseFilters, stapleIds, openRecipe, jainMode, vratMode, reloadSaved } = useApp();
  const [folder, setFolder] = useState('All Saved');
  const [rows, setRows] = useState<RankedRecipe[]>([]);
  const [journal, setJournal] = useState<JournalRow[]>([]);
  const [totals, setTotals] = useState({ cooked: 0, rescued: 0, saved: 0 });
  const [custom, setCustom] = useState(false);

  const load = useCallback(async () => {
    const ids = [...saved.keys()];
    const [r, j, t] = await Promise.all([getRankedByIds(db, ids, baseFilters, stapleIds), loadJournal(db), journalTotals(db)]);
    setRows(r);
    setJournal(j);
    setTotals(t);
  }, [baseFilters, db, saved, stapleIds]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const unlocked = useMemo(() => new Set(journal.map((j) => j.cuisine)), [journal]);
  const stamps = PASSPORT_REGIONS.filter((p) => unlocked.has(p.cuisine)).length;

  const visible = rows.filter((r) => {
    if (jainMode && !r.is_jain) return false;
    if (vratMode && !r.is_vrat) return false;
    const f = saved.get(r.id)?.folder_name ?? 'All Saved';
    return folder === 'All Saved' || f === folder;
  });

  const cycleFolder = async (id: number) => {
    const cur = saved.get(id)?.folder_name ?? 'All Saved';
    const order = FOLDERS.slice(1);
    const next = order[(order.indexOf(cur) + 1) % order.length];
    await setSavedFolder(db, id, next);
    await reloadSaved();
    haptic.tick();
  };

  return (
    <View style={styles.screen}>
      <AppBar />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Food rescue savings */}
        <View style={styles.rescue}>
          <Txt variant="titleMedium" color={colors.onJainContainer}>
            Food rescue
          </Txt>
          <Txt variant="bodySmall" color={colors.onJainContainer} style={{ opacity: 0.85 }}>
            Every dish you cook from what you already own saves food and rupees.
          </Txt>
          <View style={styles.statRow}>
            <Stat icon="restaurant" value={totals.cooked} label="Dishes cooked" />
            <Stat icon="recycling" value={totals.rescued} label="Items rescued" />
            <Stat icon="savings" value={totals.saved} label="Money saved" money />
          </View>
        </View>

        {/* Culinary passport */}
        <View style={styles.sectionHead}>
          <Txt variant="titleLarge">India culinary passport</Txt>
          <Txt variant="labelLarge" color={colors.primary}>
            {stamps} / {PASSPORT_REGIONS.length}
          </Txt>
        </View>
        <View style={styles.passport}>
          {PASSPORT_REGIONS.map((p) => {
            const on = unlocked.has(p.cuisine);
            return (
              <View key={p.cuisine} style={[styles.stamp, on ? { backgroundColor: colors.secondaryContainer } : { opacity: 0.55 }]}>
                <MSIcon name={p.icon} size={24} color={on ? colors.onSecondaryContainer : colors.outline} filled={on} />
                <Txt variant="labelSmall" color={on ? colors.onSecondaryContainer : colors.onSurfaceVariant} numberOfLines={1} style={{ marginTop: 2, fontSize: 9.5, letterSpacing: 0, paddingHorizontal: 2 }}>
                  {cuisineLabel(p.cuisine).replace(' & Goan', '').replace(' & East', '')}
                </Txt>
                <Txt variant="labelSmall" color={on ? colors.jainSuccess : colors.outline} style={{ fontSize: 9 }}>
                  {on ? 'STAMPED' : 'LOCKED'}
                </Txt>
              </View>
            );
          })}
        </View>

        {/* Cooked journal */}
        <View style={styles.sectionHead}>
          <Txt variant="titleLarge">Cooked it! journal</Txt>
        </View>
        {journal.length === 0 ? (
          <Txt variant="bodyMedium" color={colors.onSurfaceVariant}>
            Finish a dish in Cooking Mode and it lands here, with a photo if you like.
          </Txt>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {journal.slice(0, 12).map((j) => {
              const art = recipeArt(j.cuisine, null, false, j.recipe_title);
              return (
                <Animated.View key={j.id} entering={FadeIn.duration(250)} style={styles.jCard}>
                  {j.photo_uri ? (
                    <Image source={{ uri: j.photo_uri }} style={styles.jPhoto} />
                  ) : (
                    <View style={[styles.jPhoto, { backgroundColor: art.bg, alignItems: 'center', justifyContent: 'center' }]}>
                      <MSIcon name={art.icon} size={40} color={art.tint} filled />
                    </View>
                  )}
                  <View style={{ padding: 10 }}>
                    <Txt variant="titleSmall" numberOfLines={2}>
                      {j.recipe_title}
                    </Txt>
                    <Txt variant="labelSmall" color={colors.onSurfaceVariant}>
                      {relativeDay(j.cooked_at)}
                    </Txt>
                    <View style={[styles.rate, { backgroundColor: j.rating === 'more_spice' ? colors.tertiaryContainer : colors.jainContainer }]}>
                      <Txt variant="labelSmall" color={j.rating === 'more_spice' ? colors.onTertiaryContainer : colors.onJainContainer}>
                        {j.rating === 'more_spice' ? 'Needs more spice' : 'Nailed it!'}
                      </Txt>
                    </View>
                  </View>
                </Animated.View>
              );
            })}
          </ScrollView>
        )}

        {/* Cookbook */}
        <View style={[styles.sectionHead, { marginTop: 28 }]}>
          <Txt variant="titleLarge">My cookbook</Txt>
          <M3Pressable onPress={() => setCustom(true)} rippleColor={colors.onPrimaryContainer} style={styles.family} accessibilityRole="button">
            <MSIcon name="add" size={18} color={colors.onPrimaryContainer} />
            <Txt variant="labelLarge" color={colors.onPrimaryContainer}>
              Family recipe
            </Txt>
          </M3Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
          {FOLDERS.map((f) => (
            <M3FilterChip key={f} label={f} selected={folder === f} onPress={() => setFolder(f)} />
          ))}
        </ScrollView>
        {visible.length === 0 ? (
          <View style={styles.empty}>
            <MSIcon name="bookmark" size={44} color={colors.outline} />
            <Txt variant="titleMedium" style={{ marginTop: 8 }}>
              Nothing saved here yet
            </Txt>
            <Txt variant="bodyMedium" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
              Tap the bookmark on any dish, swipe right in the deck, or add a family recipe.
            </Txt>
          </View>
        ) : (
          visible.map((r, i) => {
            const note = saved.get(r.id)?.personal_note;
            return (
              <View key={r.id}>
                <RecipeCard recipe={r} index={i} onPress={() => openRecipe(r.id)} />
                <View style={styles.cardFoot}>
                  <M3Pressable onPress={() => void cycleFolder(r.id)} rippleColor={colors.primary} style={styles.folderPill} accessibilityLabel="Change folder">
                    <MSIcon name="style" size={14} color={colors.primary} />
                    <Txt variant="labelSmall" color={colors.primary}>
                      {saved.get(r.id)?.folder_name ?? 'All Saved'}
                    </Txt>
                  </M3Pressable>
                  {note ? (
                    <Txt variant="bodySmall" color={colors.onSurfaceVariant} numberOfLines={1} style={{ flex: 1, fontFamily: fonts.medium }}>
                      "{note}"
                    </Txt>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
      <CustomRecipeSheet
        visible={custom}
        onClose={() => {
          setCustom(false);
          bump();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  rescue: { padding: 16, borderRadius: 24, backgroundColor: colors.jainContainer },
  statRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.65)' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 12 },
  passport: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stamp: { width: '23.2%', alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: colors.surfaceContainerLow, borderWidth: 1, borderColor: colors.outlineVariant },
  jCard: { width: 168, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.surfaceContainerLowest, borderWidth: 1, borderColor: colors.outlineVariant },
  jPhoto: { width: '100%', height: 100 },
  rate: { alignSelf: 'flex-start', paddingHorizontal: 8, height: 20, borderRadius: 10, justifyContent: 'center', marginTop: 6 },
  family: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.primaryContainer },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -4, marginBottom: 14, paddingHorizontal: 6 },
  folderPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: colors.primaryContainer },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 },
});
