import React from 'react';
import { StyleSheet, View } from 'react-native';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import type { RankedRecipe } from '@/db/types';
import { useApp } from '@/state/AppStore';
import { colors } from '@/theme/m3Tokens';
import { formatMinutes } from '@/utils/format';
import { cuisineLabel, recipeArt } from '@/utils/recipeArt';

export const TILE_WIDTH = 168;

/** Compact card for the horizontal section rows: illustration, 2-line title, time, one status badge. */
export const RecipeTile = React.memo(function RecipeTile({ recipe, onPress }: { recipe: RankedRecipe; onPress: () => void }) {
  const { isSaved, toggleSaved, pantry } = useApp();
  const saved = isSaved(recipe.id);
  const art = recipeArt(recipe.cuisine, recipe.course, !!recipe.is_jain, recipe.title);
  const hasPantry = pantry.size > 0;

  let badge: { text: string; bg: string; fg: string; icon?: string } | null = null;
  if (hasPantry && recipe.missing_count <= 0) badge = { text: 'Ready', bg: colors.jainContainer, fg: colors.onJainContainer, icon: 'check_circle' };
  else if (hasPantry) badge = { text: `Missing ${recipe.missing_count}`, bg: recipe.missing_count <= 2 ? colors.tertiaryContainer : colors.surfaceContainerHigh, fg: recipe.missing_count <= 2 ? colors.onTertiaryContainer : colors.onSurfaceVariant };
  else if (recipe.is_jain) badge = { text: 'Jain', bg: colors.jainContainer, fg: colors.onJainContainer, icon: 'eco' };

  return (
    <M3Pressable onPress={onPress} rippleColor={colors.primary} scaleTo={0.98} style={styles.tile} accessibilityRole="button" accessibilityLabel={recipe.title}>
      <View style={[styles.art, { backgroundColor: art.bg }]}>
        <MSIcon name={art.icon} size={44} color={art.tint} filled />
        <M3Pressable borderless onPress={() => toggleSaved(recipe.id)} style={styles.bookmark} accessibilityLabel={saved ? 'Remove from cookbook' : 'Save to cookbook'} rippleColor={colors.primary}>
          <MSIcon name="bookmark" size={20} color={saved ? colors.primary : colors.onSurfaceVariant} filled={saved} />
        </M3Pressable>
      </View>
      <View style={styles.body}>
        <Txt variant="titleSmall" numberOfLines={2} style={{ minHeight: 40 }}>
          {recipe.title}
        </Txt>
        <Txt variant="labelSmall" color={colors.onSurfaceVariant} numberOfLines={1}>
          {formatMinutes(recipe.prep_cook_mins)} • {cuisineLabel(recipe.cuisine)}
        </Txt>
        <View style={styles.badgeRow}>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: badge.bg }]}>
              {badge.icon ? <MSIcon name={badge.icon} size={12} color={badge.fg} filled /> : null}
              <Txt variant="labelSmall" color={badge.fg}>
                {badge.text}
              </Txt>
            </View>
          ) : null}
          {recipe.expiring_boost_score > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.primaryContainer }]}>
              <MSIcon name="schedule" size={12} color={colors.onPrimaryContainer} filled />
            </View>
          ) : null}
        </View>
      </View>
    </M3Pressable>
  );
});

export function TileSkeleton() {
  return <View style={[styles.tile, { height: 196, backgroundColor: colors.surfaceContainerLow, borderColor: 'transparent' }]} />;
}

const styles = StyleSheet.create({
  tile: { width: TILE_WIDTH, borderRadius: 20, backgroundColor: colors.surfaceContainerLowest, borderWidth: 1, borderColor: colors.outlineVariant },
  art: { height: 92, alignItems: 'center', justifyContent: 'center' },
  bookmark: { position: 'absolute', top: 4, right: 4, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  body: { padding: 10, gap: 3 },
  badgeRow: { flexDirection: 'row', gap: 4, height: 22, marginTop: 3 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, height: 22, borderRadius: 11 },
});
