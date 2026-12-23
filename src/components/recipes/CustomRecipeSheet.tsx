import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { M3BottomSheet } from '@/components/m3/M3BottomSheet';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { getRecipeDetail } from '@/db/queries';
import { createCustomRecipe, saveRecipe, setSavedFolder, updateCustomRecipe } from '@/db/userStore';
import { useApp } from '@/state/AppStore';
import { colors, fonts } from '@/theme/m3Tokens';
import { suggestIngredients } from '@/utils/matchText';
import { haptic } from '@/utils/haptics';
import { CUISINE_FILTERS, cuisineLabel } from '@/utils/recipeArt';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Set to edit an existing family recipe instead of creating one. */
  editId?: number | null;
  onSaved?: () => void;
}

/** "Family Recipe" editor: stored as a real recipe so the same offline engine matches it to your pantry. */
export function CustomRecipeSheet({ visible, onClose, editId = null, onSaved }: Props) {
  const db = useSQLiteContext();
  const { ingredients, byId, aliasIndex, isVisible, stapleIds, showToast, bump, reloadSaved } = useApp();
  const [title, setTitle] = useState('');
  const [cuisine, setCuisine] = useState('North Indian');
  const [mins, setMins] = useState(30);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const [method, setMethod] = useState('');
  const [saving, setSaving] = useState(false);
  const [servings, setServings] = useState(4);

  // editing: start from what is stored
  useEffect(() => {
    if (!visible || editId == null) return;
    let live = true;
    getRecipeDetail(db, editId).then((d) => {
      if (!live || !d) return;
      setTitle(d.title);
      setCuisine(d.cuisine);
      setMins(d.prep_cook_mins);
      setServings(d.servings);
      setPicked(d.ingredients.map((i) => i.ingredient_id));
      setMethod(d.steps.map((s) => s.text).join('\n'));
      setQ('');
      setSaving(false);
    });
    return () => {
      live = false;
    };
  }, [db, editId, visible]);

  const suggestions = useMemo(() => {
    const ids = suggestIngredients(q, aliasIndex, 14);
    return ids.map((id) => byId.get(id)).filter((i): i is NonNullable<typeof i> => !!i && !picked.includes(i.id));
  }, [aliasIndex, byId, picked, q]);

  const reset = () => {
    setTitle('');
    setCuisine('North Indian');
    setMins(30);
    setQ('');
    setPicked([]);
    setMethod('');
    setSaving(false);
  };

  const canSave = title.trim().length >= 2 && picked.length >= 1 && method.trim().length >= 5;

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    const steps = method
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const input = { title: title.trim(), cuisine, minutes: mins, servings, steps, ingredientIds: picked };
    if (editId != null) {
      await updateCustomRecipe(db, editId, input, ingredients, stapleIds);
      showToast('Recipe updated');
    } else {
      const id = await createCustomRecipe(db, input, ingredients, stapleIds);
      await saveRecipe(db, id, 'Family Originals');
      await setSavedFolder(db, id, 'Family Originals');
      await reloadSaved();
      showToast('Family recipe saved to your cookbook');
    }
    bump();
    haptic.success();
    onSaved?.();
    reset();
    onClose();
  };

  return (
    <M3BottomSheet visible={visible} onClose={onClose} heightFraction={0.92} title={editId != null ? 'Edit family recipe' : 'Add a family recipe'}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          NAME
        </Txt>
        <TextInput value={title} onChangeText={setTitle} placeholder="Dadi's kadhi" placeholderTextColor={colors.outline} style={styles.input} />

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          CUISINE
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {CUISINE_FILTERS.map((c) => (
            <M3FilterChip key={c} label={cuisineLabel(c)} selected={cuisine === c} onPress={() => setCuisine(c)} compact />
          ))}
        </ScrollView>

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          TOTAL TIME
        </Txt>
        <View style={styles.stepper}>
          <M3Pressable borderless onPress={() => setMins((m) => Math.max(5, m - 5))} style={styles.stepBtn} rippleColor={colors.primary} accessibilityLabel="Less time">
            <MSIcon name="remove" size={22} color={colors.primary} />
          </M3Pressable>
          <Txt variant="titleMedium" style={{ minWidth: 80, textAlign: 'center' }}>
            {mins} min
          </Txt>
          <M3Pressable borderless onPress={() => setMins((m) => Math.min(240, m + 5))} style={styles.stepBtn} rippleColor={colors.primary} accessibilityLabel="More time">
            <MSIcon name="add" size={22} color={colors.primary} />
          </M3Pressable>
        </View>

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          INGREDIENTS ({picked.length})
        </Txt>
        <View style={styles.chips}>
          {picked.map((id) => {
            const ing = byId.get(id);
            return ing ? <M3FilterChip key={id} label={ing.display_name} selected leading={<IngredientIcon iconKey={ing.icon_key} size={18} />} onPress={() => setPicked((p) => p.filter((x) => x !== id))} /> : null;
          })}
        </View>
        <TextInput value={q} onChangeText={setQ} placeholder="Search & tap to add: besan, dahi, hing..." placeholderTextColor={colors.outline} style={[styles.input, { marginTop: 10 }]} autoCapitalize="none" autoCorrect={false} />
        {q.length >= 2 && (
          <View style={[styles.chips, { marginTop: 8 }]}>
            {suggestions
              .filter(isVisible)
              .map((ing) => (
                <M3FilterChip
                  key={ing.id}
                  label={ing.display_name}
                  selected={false}
                  leading={<IngredientIcon iconKey={ing.icon_key} size={18} />}
                  onPress={() => {
                    setPicked((p) => [...p, ing.id]);
                    setQ('');
                  }}
                />
              ))}
          </View>
        )}

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          METHOD (one step per line)
        </Txt>
        <TextInput value={method} onChangeText={setMethod} multiline placeholder={'Whisk besan and curd...\nTemper with hing and jeera...'} placeholderTextColor={colors.outline} style={[styles.input, { minHeight: 120, textAlignVertical: 'top', paddingTop: 12 }]} />

        <M3Pressable disabled={!canSave} onPress={() => void save()} style={[styles.save, !canSave && { opacity: 0.4 }]} rippleColor="#fff" accessibilityRole="button">
          <Txt variant="labelLarge" color={colors.onPrimary}>
            {editId != null ? 'Save changes' : 'Save recipe'}
          </Txt>
        </M3Pressable>
      </ScrollView>
    </M3BottomSheet>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 18, marginBottom: 8 },
  input: { minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: colors.outline, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  save: { height: 54, borderRadius: 27, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
});
