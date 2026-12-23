import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { AppBar } from '@/components/shared/AppBar';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { M3BottomSheet } from '@/components/m3/M3BottomSheet';
import { M3Checkbox } from '@/components/m3/M3Checkbox';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { M3SegmentedBtn } from '@/components/m3/M3SegmentedBtn';
import { getRecipeDetail, getRankedByIds, rankRecipes } from '@/db/queries';
import type { GroceryRow, RankedRecipe } from '@/db/types';
import {
  AISLES,
  aisleFor,
  DAYS,
  MEALS,
  addGrocery,
  clearCheckedGrocery,
  loadGrocery,
  loadPlan,
  removeGrocery,
  removeGroceryItems,
  setPlanSlot,
  slotKey,
  toggleGrocery,
  type Day,
  type Meal,
} from '@/db/userStore';
import { useApp } from '@/state/AppStore';
import { colors, fonts } from '@/theme/m3Tokens';
import { combineQuantities } from '@/utils/format';
import { addIngredientsToGrocery, grocerySummary, missingFor } from '@/utils/grocery';
import { exactIngredient } from '@/utils/matchText';
import { haptic } from '@/utils/haptics';
import { shareGrocery } from '@/utils/whatsapp';

type Tab = 'list' | 'planner';

export default function GroceryScreen() {
  const db = useSQLiteContext();
  const { version, bump, showToast, pantry, assumedStaples, baseFilters, stapleIds, openRecipe, saved, aliasIndex, byId, isVisible, addToPantry } = useApp();
  const [tab, setTab] = useState<Tab>('list');
  const [items, setItems] = useState<GroceryRow[]>([]);
  const [draft, setDraft] = useState('');
  const [plan, setPlan] = useState<Record<string, number>>({});
  const [planRecipes, setPlanRecipes] = useState<Map<number, RankedRecipe>>(new Map());
  const [picker, setPicker] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [g, p] = await Promise.all([loadGrocery(db), loadPlan(db)]);
    setItems(g);
    setPlan(p);
    const ids = [...new Set(Object.values(p))];
    const rows = await getRankedByIds(db, ids, baseFilters, stapleIds);
    setPlanRecipes(new Map(rows.map((r) => [r.id, r])));
  }, [baseFilters, db, stapleIds]);

  useEffect(() => {
    void reload();
  }, [reload, version]);

  const grouped = useMemo(() => {
    const map = new Map<string, GroceryRow[]>();
    for (const it of items) {
      const list = map.get(it.aisle) ?? [];
      list.push(it);
      map.set(it.aisle, list);
    }
    const order = [...AISLES, ...[...map.keys()].filter((a) => !(AISLES as readonly string[]).includes(a))];
    return order.filter((a) => map.has(a)).map((a) => ({ aisle: a, rows: map.get(a) as GroceryRow[] }));
  }, [items]);

  const addManual = async () => {
    const label = draft.trim();
    if (!label) return;
    const id = exactIngredient(label, aliasIndex);
    const ing = id != null ? byId.get(id) : undefined;
    await addGrocery(db, [{ label: label[0].toUpperCase() + label.slice(1), aisle: ing ? aisleFor(ing) : 'Spices & Pantry', ingredientId: ing?.id }]);
    setDraft('');
    haptic.tap();
    void reload();
  };

  const toggle = async (row: GroceryRow) => {
    setItems((prev) => prev.map((r) => (r.id === row.id ? { ...r, checked: row.checked ? 0 : 1 } : r)));
    await toggleGrocery(db, row.id, !row.checked);
    bump();
  };

  const unchecked = items.filter((i) => !i.checked).length;
  // bought items that name a known ingredient allowed by the current dietary mode
  const movable = items.filter((i) => {
    const ing = i.ingredient_id != null ? byId.get(i.ingredient_id) : undefined;
    return !!i.checked && !!ing && isVisible(ing);
  });

  const moveToPantry = async () => {
    const stay = items.filter((i) => i.checked).length - movable.length;
    addToPantry(movable.map((i) => i.ingredient_id as number));
    await removeGroceryItems(db, movable.map((i) => i.id));
    haptic.success();
    bump();
    showToast(`Moved ${movable.length} to your pantry${stay ? ` - ${stay} stayed on the list` : ''}`);
    void reload();
  };

  const addWeekMissing = async () => {
    const times = new Map<number, number>();
    for (const id of Object.values(plan)) times.set(id, (times.get(id) ?? 0) + 1);
    if (!times.size) {
      showToast('Plan a few meals first');
      return;
    }
    const total = { added: 0, updated: 0 };
    for (const [id, count] of times) {
      const d = await getRecipeDetail(db, id);
      if (!d) continue;
      const r = await addIngredientsToGrocery(db, missingFor(d, pantry, assumedStaples), d, count);
      total.added += r.added;
      total.updated += r.updated;
    }
    haptic.success();
    bump();
    showToast(total.added || total.updated ? grocerySummary(total) : 'You already have everything for this week');
    setTab('list');
  };

  return (
    <View style={styles.screen}>
      <AppBar />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <M3SegmentedBtn<Tab> options={[{ value: 'list', label: 'Shopping list', icon: 'shopping_cart' }, { value: 'planner', label: '7-day planner', icon: 'calendar_month' }]} value={tab} onChange={setTab} />

        {tab === 'list' ? (
          <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 16 }}>
            <View style={styles.headRow}>
              <View style={{ flex: 1 }}>
                <Txt variant="headlineSmall">Grocery list</Txt>
                <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
                  {unchecked} to buy • grouped by aisle
                </Txt>
              </View>
              <M3Pressable
                disabled={items.length === 0}
                onPress={() => void shareGrocery(items)}
                style={[styles.share, items.length === 0 && { opacity: 0.4 }]}
                rippleColor="#fff"
                accessibilityRole="button"
                accessibilityLabel="Share list to WhatsApp"
              >
                <MSIcon name="share" size={18} color={colors.onPrimary} />
                <Txt variant="labelLarge" color={colors.onPrimary}>
                  WhatsApp
                </Txt>
              </M3Pressable>
            </View>

            <View style={styles.addRow}>
              <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={() => void addManual()} placeholder="Add an item (e.g. tomatoes)" placeholderTextColor={colors.outline} style={styles.addInput} returnKeyType="done" accessibilityLabel="Add grocery item" />
              <M3Pressable onPress={() => void addManual()} style={styles.addBtn} rippleColor={colors.onPrimaryContainer} accessibilityLabel="Add item">
                <MSIcon name="add" size={24} color={colors.onPrimaryContainer} />
              </M3Pressable>
            </View>

            {grouped.length === 0 ? (
              <View style={styles.empty}>
                <MSIcon name="shopping_bag" size={48} color={colors.outline} />
                <Txt variant="titleMedium" style={{ marginTop: 8 }}>
                  Nothing to buy
                </Txt>
                <Txt variant="bodyMedium" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
                  Open a recipe and tap "Add missing", or plan your week.
                </Txt>
              </View>
            ) : (
              grouped.map(({ aisle, rows }) => (
                <Animated.View key={aisle} layout={LinearTransition.springify().damping(20)} style={styles.aisle}>
                  <Txt variant="labelMedium" color={colors.primary} style={{ marginBottom: 4 }}>
                    {aisle.toUpperCase()}
                  </Txt>
                  {rows.map((r) => (
                    <View key={r.id} style={styles.itemRow}>
                      <M3Checkbox checked={!!r.checked} onChange={() => void toggle(r)} accessibilityLabel={r.label} />
                      <View style={{ flex: 1, paddingVertical: 4 }}>
                        <Txt variant="bodyLarge" style={r.checked ? styles.struck : null}>
                          {r.label}
                          {combineQuantities(r.sources) ? (
                            <Txt variant="labelLarge" color={r.checked ? colors.outline : colors.primary}>{`  ${combineQuantities(r.sources)}`}</Txt>
                          ) : null}
                        </Txt>
                        {r.sources.length ? (
                          <Txt variant="labelSmall" color={colors.outline} numberOfLines={2}>
                            {r.sources.map((x) => x.recipe_title).join(', ')}
                          </Txt>
                        ) : null}
                      </View>
                      <M3Pressable
                        borderless
                        onPress={async () => {
                          await removeGrocery(db, r.id);
                          void reload();
                        }}
                        style={styles.del}
                        accessibilityLabel={`Remove ${r.label}`}
                        rippleColor={colors.onSurfaceVariant}
                      >
                        <MSIcon name="close" size={18} color={colors.outline} />
                      </M3Pressable>
                    </View>
                  ))}
                </Animated.View>
              ))
            )}
            {movable.length > 0 && (
              <M3Pressable onPress={() => void moveToPantry()} style={styles.weekBtn} rippleColor={colors.onPrimaryContainer} accessibilityRole="button">
                <MSIcon name="kitchen" size={20} color={colors.onPrimaryContainer} />
                <Txt variant="labelLarge" color={colors.onPrimaryContainer}>
                  Move {movable.length} bought to pantry
                </Txt>
              </M3Pressable>
            )}
            {items.some((i) => i.checked) && (
              <M3Pressable
                onPress={async () => {
                  await clearCheckedGrocery(db);
                  void reload();
                }}
                style={styles.clear}
                rippleColor={colors.primary}
              >
                <Txt variant="labelLarge" color={colors.primary}>
                  Clear bought items
                </Txt>
              </M3Pressable>
            )}
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 16 }}>
            <Txt variant="headlineSmall">This week</Txt>
            <Txt variant="bodySmall" color={colors.onSurfaceVariant} style={{ marginBottom: 12 }}>
              Tap a slot to plan a meal • long-press to clear
            </Txt>
            <View style={styles.gridHead}>
              <View style={{ width: 44 }} />
              {MEALS.map((m) => (
                <Txt key={m} variant="labelMedium" color={colors.onSurfaceVariant} style={{ flex: 1, textAlign: 'center' }}>
                  {m}
                </Txt>
              ))}
            </View>
            {DAYS.map((d: Day) => (
              <View key={d} style={styles.gridRow}>
                <Txt variant="labelLarge" color={colors.primary} style={{ width: 44 }}>
                  {d}
                </Txt>
                {MEALS.map((m: Meal) => {
                  const slot = slotKey(d, m);
                  const rec = plan[slot] ? planRecipes.get(plan[slot]) : undefined;
                  return (
                    <M3Pressable
                      key={slot}
                      onPress={() => (rec ? openRecipe(rec.id) : setPicker(slot))}
                      onLongPress={async () => {
                        if (!plan[slot]) return;
                        haptic.warning();
                        await setPlanSlot(db, slot, null);
                        void reload();
                      }}
                      rippleColor={colors.primary}
                      style={[styles.slot, rec ? { backgroundColor: colors.primaryContainer, borderColor: 'transparent' } : null]}
                      accessibilityLabel={`${d} ${m}`}
                    >
                      {rec ? (
                        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 8 }}>
                          <Txt variant="labelMedium" color={colors.onPrimaryContainer} numberOfLines={2}>
                            {rec.title}
                          </Txt>
                          {pantry.size > 0 ? (
                            <Txt variant="labelSmall" color={rec.missing_count <= 0 ? colors.jainSuccess : colors.onPrimaryContainer} style={{ opacity: 0.8 }}>
                              {rec.missing_count <= 0 ? 'Ready' : `Missing ${rec.missing_count}`}
                            </Txt>
                          ) : null}
                        </View>
                      ) : (
                        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                          <MSIcon name="add" size={20} color={colors.outline} />
                        </View>
                      )}
                    </M3Pressable>
                  );
                })}
              </View>
            ))}
            <M3Pressable onPress={() => void addWeekMissing()} style={styles.weekBtn} rippleColor={colors.onPrimaryContainer} accessibilityRole="button">
              <MSIcon name="playlist_add" size={20} color={colors.onPrimaryContainer} />
              <Txt variant="labelLarge" color={colors.onPrimaryContainer}>
                Add week's missing items to grocery
              </Txt>
            </M3Pressable>
          </Animated.View>
        )}
      </ScrollView>

      <PlannerPicker
        slot={picker}
        savedIds={[...saved.keys()]}
        onClose={() => setPicker(null)}
        onPick={async (recipeId) => {
          if (picker) await setPlanSlot(db, picker, recipeId);
          setPicker(null);
          haptic.success();
          void reload();
        }}
      />
    </View>
  );
}

function PlannerPicker({ slot, savedIds, onClose, onPick }: { slot: string | null; savedIds: number[]; onClose: () => void; onPick: (id: number) => void }) {
  const db = useSQLiteContext();
  const { baseFilters, stapleIds, pantry } = useApp();
  const [rows, setRows] = useState<RankedRecipe[]>([]);
  const [q, setQ] = useState('');
  const [savedRows, setSavedRows] = useState<RankedRecipe[]>([]);

  useEffect(() => {
    if (!slot) return;
    setQ('');
    getRankedByIds(db, savedIds, baseFilters, stapleIds).then(setSavedRows);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot]);

  useEffect(() => {
    if (!slot) return;
    const t = setTimeout(() => {
      rankRecipes(db, { ...baseFilters, search: q, limit: 25, offset: 0 }, stapleIds).then(setRows);
    }, 120);
    return () => clearTimeout(t);
  }, [db, slot, q, baseFilters, stapleIds]);

  const list = q ? rows : [...savedRows, ...rows.filter((r) => !savedRows.some((s) => s.id === r.id))];
  return (
    <M3BottomSheet visible={slot != null} onClose={onClose} heightFraction={0.82} title={slot ? `Plan ${slot.replace('-', ' • ')}` : ''}>
      <View style={styles.pickSearch}>
        <MSIcon name="search" size={20} color={colors.onSurfaceVariant} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search dishes" placeholderTextColor={colors.outline} style={{ flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8 }} keyboardShouldPersistTaps="handled">
        {!q && savedRows.length > 0 && (
          <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={{ marginBottom: 6 }}>
            FROM YOUR COOKBOOK
          </Txt>
        )}
        {list.map((r) => (
          <M3Pressable key={r.id} onPress={() => onPick(r.id)} rippleColor={colors.primary} style={styles.pickRow}>
            <View style={{ flex: 1 }}>
              <Txt variant="titleSmall" numberOfLines={2}>
                {r.title}
              </Txt>
              <Txt variant="labelSmall" color={colors.onSurfaceVariant}>
                {r.prep_cook_mins} min • {r.cuisine}
                {pantry.size > 0 ? ` • ${r.missing_count <= 0 ? 'ready' : `missing ${r.missing_count}`}` : ''}
              </Txt>
            </View>
            <MSIcon name="add_circle" size={24} color={colors.primary} />
          </M3Pressable>
        ))}
      </ScrollView>
    </M3BottomSheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  share: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.jainSuccess },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  addInput: { flex: 1, height: 48, borderRadius: 24, backgroundColor: colors.surfaceContainerHigh, paddingHorizontal: 18, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface },
  addBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  aisle: { marginTop: 18, padding: 14, borderRadius: 20, backgroundColor: colors.surfaceContainerLowest, borderWidth: 1, borderColor: colors.outlineVariant },
  itemRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 6 },
  struck: { textDecorationLine: 'line-through', color: colors.outline },
  del: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  clear: { alignSelf: 'center', height: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', marginTop: 12 },
  empty: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 24 },
  gridHead: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  slot: { flex: 1, height: 64, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outlineVariant, backgroundColor: colors.surfaceContainerLowest },
  weekBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: 26, backgroundColor: colors.primaryContainer, marginTop: 16 },
  pickSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingHorizontal: 14, height: 44, borderRadius: 22, backgroundColor: colors.surfaceContainerHigh },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: colors.surfaceContainerLowest, borderWidth: 1, borderColor: colors.outlineVariant, marginBottom: 8 },
});
