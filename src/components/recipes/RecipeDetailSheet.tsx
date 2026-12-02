import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { M3BottomSheet } from '@/components/m3/M3BottomSheet';
import { M3Checkbox } from '@/components/m3/M3Checkbox';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { M3SegmentedBtn } from '@/components/m3/M3SegmentedBtn';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { getRecipeDetail } from '@/db/queries';
import type { RecipeDetail, RecipeIngredientRow } from '@/db/types';
import { DAYS, MEALS, loadPlan, setPlanSlot, setSavedNote, slotKey } from '@/db/userStore';
import { useApp } from '@/state/AppStore';
import { colors, fonts } from '@/theme/m3Tokens';
import { formatMinutes, scaleLabel } from '@/utils/format';
import { addIngredientsToGrocery, missingFor } from '@/utils/grocery';
import { haptic } from '@/utils/haptics';
import { cuisineLabel, recipeArt } from '@/utils/recipeArt';

type Mult = '1' | '2' | '4';

function IngredientRow({ row, mult, checked, assumed, onToggle, jain }: { row: RecipeIngredientRow; mult: number; checked: boolean; assumed: boolean; onToggle: () => void; jain: boolean }) {
  const label = scaleLabel(row.raw_label, row.quantity_num, mult);
  return (
    <View style={styles.ingRow}>
      <M3Checkbox checked={checked} disabled={assumed} onChange={onToggle} variant={jain ? 'jain' : 'default'} accessibilityLabel={row.display_name} />
      <IngredientIcon iconKey={row.icon_key} size={22} opacity={checked ? 1 : 0.7} />
      <View style={{ flex: 1 }}>
        <Txt variant="bodyMedium" color={checked ? colors.onSurface : colors.onSurface} style={{ fontFamily: fonts.medium }}>
          {label}
        </Txt>
        {assumed ? (
          <Txt variant="labelSmall" color={colors.outline}>
            Assumed pantry staple
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

/** Recipe detail: 1x/2x/4x scaler, in-kitchen vs missing checklist, Jain swaps, planner, notes, cooking mode. */
export function RecipeDetailSheet() {
  const db = useSQLiteContext();
  const { recipeId, closeRecipe, pantry, assumedStaples, togglePantry, jainMode, isSaved, toggleSaved, saved, showToast, startCooking, openRecipe, bump } = useApp();
  const [detail, setDetail] = useState<RecipeDetail | null>(null);
  const [mult, setMult] = useState<Mult>('1');
  const [note, setNote] = useState('');
  const [plan, setPlan] = useState<Record<string, number>>({});
  const [planning, setPlanning] = useState(false);

  useEffect(() => {
    if (recipeId == null) return;
    let live = true;
    setDetail(null);
    setMult('1');
    setPlanning(false);
    (async () => {
      const [d, p] = await Promise.all([getRecipeDetail(db, recipeId), loadPlan(db)]);
      if (!live) return;
      setDetail(d);
      setPlan(p);
      setNote(saved.get(recipeId)?.personal_note ?? '');
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, recipeId]);

  const m = Number(mult);
  const missing = useMemo(() => (detail ? missingFor(detail, pantry, assumedStaples) : []), [detail, pantry, assumedStaples]);
  const have = useMemo(() => (detail ? detail.ingredients.filter((i) => !missing.includes(i)) : []), [detail, missing]);
  const total = detail?.ingredients.length ?? 0;
  const art = detail ? recipeArt(detail.cuisine, detail.course, !!detail.is_jain, detail.title) : null;
  const showSwaps = !!detail && !detail.is_jain && detail.swaps.length > 0;
  const isSavedNow = recipeId != null && isSaved(recipeId);

  const addMissing = async () => {
    if (!missing.length) return;
    const n = await addIngredientsToGrocery(db, missing);
    haptic.success();
    bump();
    showToast(n ? `Added ${n} item${n > 1 ? 's' : ''} to your grocery list` : 'Those items are already on your list');
  };

  const planSlot = async (slot: string) => {
    if (!detail) return;
    const taken = plan[slot] === detail.id;
    await setPlanSlot(db, slot, taken ? null : detail.id);
    setPlan((p) => {
      const n = { ...p };
      if (taken) delete n[slot];
      else n[slot] = detail.id;
      return n;
    });
    haptic.tick();
    bump();
  };

  return (
    <M3BottomSheet visible={recipeId != null} onClose={closeRecipe} heightFraction={0.94} bare backgroundColor={colors.surface}>
      {detail && art ? (
        <View style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ paddingBottom: 110 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={[styles.hero, { backgroundColor: art.bg }]}>
              <View style={styles.grab} />
              <MSIcon name={art.icon} size={72} color={art.tint} filled />
              <M3Pressable borderless style={[styles.fab, { left: 16 }]} onPress={closeRecipe} accessibilityLabel="Close" rippleColor={art.tint}>
                <MSIcon name="close" size={22} color={art.tint} />
              </M3Pressable>
              <M3Pressable borderless style={[styles.fab, { right: 16 }]} onPress={() => toggleSaved(detail.id)} accessibilityLabel="Save" rippleColor={art.tint}>
                <MSIcon name="bookmark" size={22} color={art.tint} filled={isSavedNow} />
              </M3Pressable>
            </View>

            <View style={styles.pad}>
              <Txt variant="headlineSmall">{detail.title}</Txt>
              <View style={styles.metaRow}>
                <View style={styles.meta}>
                  <MSIcon name="schedule" size={16} color={colors.onSurfaceVariant} />
                  <Txt variant="labelLarge" color={colors.onSurfaceVariant}>
                    {formatMinutes(detail.prep_cook_mins)}
                  </Txt>
                </View>
                <Txt variant="labelLarge" color={colors.onSurfaceVariant}>
                  {cuisineLabel(detail.cuisine)}
                </Txt>
                {detail.course ? (
                  <Txt variant="labelLarge" color={colors.onSurfaceVariant}>
                    {detail.course}
                  </Txt>
                ) : null}
                {detail.is_jain ? <Badge icon="eco" text="Jain" bg={colors.jainContainer} fg={colors.onJainContainer} /> : null}
                {detail.is_vrat ? <Badge icon="celebration" text="Vrat" bg={colors.tertiaryContainer} fg={colors.onTertiaryContainer} /> : null}
                {detail.diet_type !== 'veg' ? <Badge text={detail.diet_type === 'egg' ? 'Contains egg' : 'Non-veg'} bg={colors.errorContainer} fg={colors.onErrorContainer} /> : null}
              </View>

              {/* serving scaler */}
              <View style={styles.scaleRow}>
                <View style={{ flex: 1 }}>
                  <Txt variant="titleSmall">Servings</Txt>
                  <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
                    Makes about {detail.servings * m} - quantities scale automatically
                  </Txt>
                </View>
                <View style={{ width: 204 }}>
                  <M3SegmentedBtn<Mult> options={[{ value: '1', label: '1x' }, { value: '2', label: '2x' }, { value: '4', label: '4x' }]} value={mult} onChange={setMult} />
                </View>
              </View>

              {/* readiness */}
              <View style={styles.ready}>
                <View style={{ flex: 1 }}>
                  <Txt variant="titleSmall" color={missing.length === 0 ? colors.onJainContainer : colors.onSurface}>
                    {missing.length === 0 ? 'You have everything!' : `You have ${have.length} of ${total} ingredients`}
                  </Txt>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${total ? (have.length / total) * 100 : 0}%`, backgroundColor: missing.length === 0 ? colors.jainSuccess : colors.primary }]} />
                  </View>
                </View>
                <M3Pressable disabled={!missing.length} onPress={addMissing} rippleColor={colors.onPrimaryContainer} style={[styles.groceryBtn, !missing.length && { opacity: 0.4 }]} accessibilityRole="button">
                  <MSIcon name="add_shopping_cart" size={18} color={colors.onPrimaryContainer} />
                  <Txt variant="labelMedium" color={colors.onPrimaryContainer}>
                    Add missing
                  </Txt>
                </M3Pressable>
              </View>

              {/* Jain swaps */}
              {showSwaps && (
                <View style={styles.swaps}>
                  <View style={styles.swapHead}>
                    <MSIcon name="eco" size={20} color={colors.jainSuccess} filled />
                    <Txt variant="titleSmall" color={colors.onJainContainer}>
                      Make it Jain
                    </Txt>
                  </View>
                  {detail.swaps.map((s) => (
                    <View key={s.ingredient_id} style={{ marginTop: 6 }}>
                      <Txt variant="bodyMedium" color={colors.onJainContainer} style={{ fontFamily: fonts.medium }}>
                        {s.swap_text}
                      </Txt>
                      {s.note ? (
                        <Txt variant="bodySmall" color={colors.onJainContainer} style={{ opacity: 0.8 }}>
                          {s.note}
                        </Txt>
                      ) : null}
                    </View>
                  ))}
                  {jainMode ? null : (
                    <Txt variant="labelSmall" color={colors.onJainContainer} style={{ marginTop: 8, opacity: 0.7 }}>
                      Turn on Jain Mode in Settings to hide non-Jain recipes entirely.
                    </Txt>
                  )}
                </View>
              )}

              <Txt variant="titleMedium" style={styles.h}>
                In your kitchen ({have.length})
              </Txt>
              {have.length === 0 ? (
                <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
                  Nothing yet - add ingredients from the Pantry tab.
                </Txt>
              ) : (
                have.map((r) => <IngredientRow key={r.ingredient_id} row={r} mult={m} checked assumed={assumedStaples.has(r.ingredient_id) && !pantry.has(r.ingredient_id)} jain={jainMode} onToggle={() => togglePantry(r.ingredient_id)} />)
              )}

              <Txt variant="titleMedium" style={styles.h}>
                Missing ({missing.length})
              </Txt>
              {missing.length === 0 ? (
                <Txt variant="bodySmall" color={colors.jainSuccess}>
                  Nothing missing.
                </Txt>
              ) : (
                missing.map((r) => <IngredientRow key={r.ingredient_id} row={r} mult={m} checked={false} assumed={false} jain={jainMode} onToggle={() => togglePantry(r.ingredient_id)} />)
              )}
              {detail.extras.length > 0 && (
                <View style={styles.extras}>
                  <Txt variant="labelMedium" color={colors.onSurfaceVariant}>
                    ALSO NEEDED (not tracked in your pantry)
                  </Txt>
                  {detail.extras.map((e, i) => (
                    <Txt key={i} variant="bodySmall" color={colors.onSurfaceVariant}>
                      • {e}
                    </Txt>
                  ))}
                </View>
              )}

              {detail.pairing ? (
                <View style={styles.infoRow}>
                  <MSIcon name="restaurant" size={18} color={colors.tertiary} />
                  <Txt variant="bodyMedium" style={{ flex: 1 }}>
                    <Txt variant="labelLarge">Pairs with: </Txt>
                    {detail.pairing}
                  </Txt>
                </View>
              ) : null}
              {detail.leftover_next_dish ? (
                <M3Pressable disabled={!detail.leftover_recipe_id} onPress={() => detail.leftover_recipe_id && openRecipe(detail.leftover_recipe_id)} style={styles.leftover} rippleColor={colors.jainSuccess}>
                  <MSIcon name="recycling" size={20} color={colors.jainSuccess} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="labelLarge" color={colors.onJainContainer}>
                      Leftover chain
                    </Txt>
                    <Txt variant="bodySmall" color={colors.onJainContainer}>
                      {detail.leftover_next_dish}
                    </Txt>
                    {detail.leftover_recipe_title ? (
                      <Txt variant="labelSmall" color={colors.jainSuccess} style={{ marginTop: 2 }}>
                        Try: {detail.leftover_recipe_title} →
                      </Txt>
                    ) : null}
                  </View>
                </M3Pressable>
              ) : null}

              <Txt variant="titleMedium" style={styles.h}>
                Method
              </Txt>
              {detail.steps.map((s) => (
                <View key={s.step} style={styles.stepRow}>
                  <View style={styles.stepNum}>
                    <Txt variant="labelMedium" color={colors.onPrimaryContainer}>
                      {s.step}
                    </Txt>
                  </View>
                  <Txt variant="bodyMedium" style={{ flex: 1 }}>
                    {s.text}
                    {s.timer_secs ? <Txt variant="labelMedium" color={colors.primary}>{`  (${Math.max(1, Math.round(s.timer_secs / 60))} min)`}</Txt> : null}
                  </Txt>
                </View>
              ))}

              {/* planner */}
              <Txt variant="titleMedium" style={styles.h}>
                Add to meal planner
              </Txt>
              <M3Pressable onPress={() => setPlanning((v) => !v)} style={styles.planToggle} rippleColor={colors.primary}>
                <MSIcon name="calendar_month" size={18} color={colors.primary} />
                <Txt variant="labelLarge" color={colors.primary}>
                  {Object.entries(plan).filter(([, id]) => id === detail.id).map(([s]) => s).join(', ') || 'Pick a day & meal'}
                </Txt>
                <MSIcon name={planning ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={20} color={colors.primary} />
              </M3Pressable>
              {planning && (
                <View style={{ marginTop: 10, gap: 8 }}>
                  {MEALS.map((meal) => (
                    <View key={meal}>
                      <Txt variant="labelSmall" color={colors.onSurfaceVariant} style={{ marginBottom: 4 }}>
                        {meal.toUpperCase()}
                      </Txt>
                      <View style={styles.chipRow}>
                        {DAYS.map((d) => {
                          const k = slotKey(d, meal);
                          return <M3FilterChip key={k} label={d} selected={plan[k] === detail.id} onPress={() => void planSlot(k)} />;
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* notes */}
              <Txt variant="titleMedium" style={styles.h}>
                My notes
              </Txt>
              <TextInput
                value={note}
                onChangeText={setNote}
                onBlur={() => {
                  if (!isSavedNow && !note.trim()) return;
                  if (!isSavedNow) toggleSaved(detail.id);
                  void setSavedNote(db, detail.id, note);
                }}
                multiline
                placeholder="Less oil next time, add kasuri methi..."
                placeholderTextColor={colors.outline}
                style={styles.notes}
              />
              {detail.source_url ? (
                <Txt variant="labelSmall" color={colors.outline} style={{ marginTop: 14 }}>
                  Adapted from Archana's Kitchen (archanaskitchen.com)
                </Txt>
              ) : detail.source === 'food.com' ? (
                <Txt variant="labelSmall" color={colors.outline} style={{ marginTop: 14 }}>
                  Adapted from the Food.com recipe collection
                </Txt>
              ) : null}
            </View>
          </ScrollView>

          <View style={styles.cookBar}>
            <M3Pressable
              onPress={() => {
                haptic.medium();
                const id = detail.id;
                closeRecipe();
                setTimeout(() => startCooking(id), 260);
              }}
              style={styles.cook}
              rippleColor="#fff"
              accessibilityRole="button"
              accessibilityLabel="Start cooking"
            >
              <MSIcon name="play_circle" size={22} color={colors.onPrimary} filled />
              <Txt variant="labelLarge" color={colors.onPrimary}>
                Start cooking - hands free
              </Txt>
            </M3Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.loading}>
          <Txt variant="bodyMedium" color={colors.onSurfaceVariant}>
            Loading recipe...
          </Txt>
        </View>
      )}
    </M3BottomSheet>
  );
}

function Badge({ icon, text, bg, fg }: { icon?: string; text: string; bg: string; fg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon ? <MSIcon name={icon} size={14} color={fg} filled /> : null}
      <Txt variant="labelSmall" color={fg}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { height: 168, alignItems: 'center', justifyContent: 'center' },
  grab: { position: 'absolute', top: 10, width: 32, height: 4, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.18)' },
  fab: { position: 'absolute', top: 22, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  pad: { padding: 20 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, height: 24, borderRadius: 12 },
  scaleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 14, borderRadius: 20, backgroundColor: colors.surfaceContainerLow },
  ready: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 14, borderRadius: 20, backgroundColor: colors.surfaceContainerLow },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceContainerHighest, marginTop: 8, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  groceryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: colors.primaryContainer },
  swaps: { marginTop: 14, padding: 14, borderRadius: 20, backgroundColor: colors.jainContainer },
  swapHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  h: { marginTop: 22, marginBottom: 6 },
  ingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  extras: { marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: colors.surfaceContainerLow, gap: 2 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  leftover: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, padding: 14, borderRadius: 20, backgroundColor: colors.jainContainer },
  stepRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  planToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.outline, alignSelf: 'flex-start' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  notes: { minHeight: 80, borderRadius: 16, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceContainerLowest, padding: 12, fontFamily: fonts.regular, fontSize: 14, color: colors.onSurface, textAlignVertical: 'top' },
  cookBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
  cook: { height: 54, borderRadius: 27, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
