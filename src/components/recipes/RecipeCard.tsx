import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import type { RankedRecipe } from '@/db/types';
import { useApp } from '@/state/AppStore';
import { colors } from '@/theme/m3Tokens';
import { formatMinutes } from '@/utils/format';
import { cuisineLabel, recipeArt } from '@/utils/recipeArt';
import { haptic } from '@/utils/haptics';

interface Props {
  recipe: RankedRecipe;
  index?: number;
  onPress: () => void;
  /** Hide pantry-match info (e.g. in the planner). */
  plain?: boolean;
}

function Pill({ icon, text, bg, fg }: { icon?: string; text: string; bg: string; fg: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <MSIcon name={icon} size={13} color={fg} filled /> : null}
      <Txt variant="labelSmall" color={fg}>
        {text}
      </Txt>
    </View>
  );
}

export const RecipeCard = React.memo(function RecipeCard({ recipe, index = 0, onPress, plain }: Props) {
  const { isSaved, toggleSaved, pantry } = useApp();
  const saved = isSaved(recipe.id);
  const art = recipeArt(recipe.cuisine, recipe.course, !!recipe.is_jain, recipe.title);
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const hasPantry = pantry.size > 0 && !plain;
  const ready = hasPantry && recipe.missing_count <= 0;

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 35).springify().damping(18)}>
      <M3Pressable onPress={onPress} rippleColor={colors.primary} scaleTo={0.985} style={styles.card} accessibilityRole="button" accessibilityLabel={recipe.title}>
        <View style={styles.row}>
          <View style={[styles.art, { backgroundColor: art.bg }]}>
            <MSIcon name={art.icon} size={38} color={art.tint} filled />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Txt variant="titleMedium" numberOfLines={2} style={{ flex: 1 }}>
                {recipe.title}
              </Txt>
              <M3Pressable
                borderless
                rippleColor={colors.primary}
                onPress={() => {
                  pop.value = withSequence(withTiming(0.8, { duration: 80 }), withSpring(1.25, { damping: 6 }), withSpring(1));
                  toggleSaved(recipe.id);
                }}
                accessibilityLabel={saved ? 'Remove from cookbook' : 'Save to cookbook'}
                style={styles.bookmark}
              >
                <Animated.View style={popStyle}>
                  <MSIcon name="bookmark" size={24} color={saved ? colors.primary : colors.onSurfaceVariant} filled={saved} />
                </Animated.View>
              </M3Pressable>
            </View>
            <View style={styles.meta}>
              <MSIcon name="schedule" size={14} color={colors.onSurfaceVariant} />
              <Txt variant="labelMedium" color={colors.onSurfaceVariant}>
                {formatMinutes(recipe.prep_cook_mins)}
              </Txt>
              <Txt variant="labelMedium" color={colors.outline}>
                •
              </Txt>
              <Txt variant="labelMedium" color={colors.onSurfaceVariant} numberOfLines={1} style={{ flexShrink: 1 }}>
                {cuisineLabel(recipe.cuisine)}
              </Txt>
              {recipe.diet_type !== 'veg' && (
                <Pill text={recipe.diet_type === 'egg' ? 'Egg' : 'Non-veg'} bg={colors.errorContainer} fg={colors.onErrorContainer} />
              )}
            </View>
            <View style={styles.badges}>
              {recipe.is_jain ? <Pill icon="eco" text="Jain" bg={colors.jainContainer} fg={colors.onJainContainer} /> : null}
              {recipe.is_vrat ? <Pill icon="celebration" text="Vrat" bg={colors.tertiaryContainer} fg={colors.onTertiaryContainer} /> : null}
              {hasPantry &&
                (ready ? (
                  <Pill icon="check_circle" text="Ready to cook" bg={colors.jainContainer} fg={colors.onJainContainer} />
                ) : (
                  <>
                    <Pill text={`${recipe.matched_count}/${recipe.required_count} in kitchen`} bg={colors.surfaceContainerHigh} fg={colors.onSurfaceVariant} />
                    <Pill text={`Missing ${recipe.missing_count}`} bg={recipe.missing_count <= 2 ? colors.tertiaryContainer : colors.errorContainer} fg={recipe.missing_count <= 2 ? colors.onTertiaryContainer : colors.onErrorContainer} />
                  </>
                ))}
              {hasPantry && recipe.expiring_boost_score > 0 ? <Pill icon="schedule" text="Uses expiring" bg={colors.primaryContainer} fg={colors.onPrimaryContainer} /> : null}
            </View>
          </View>
        </View>
        {recipe.leftover_next_dish ? (
          <View style={styles.leftover}>
            <MSIcon name="recycling" size={15} color={colors.jainSuccess} />
            <Txt variant="bodySmall" color={colors.onSurfaceVariant} numberOfLines={2} style={{ flex: 1 }}>
              Tomorrow: {recipe.leftover_next_dish}
            </Txt>
          </View>
        ) : null}
      </M3Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceContainerLowest, borderRadius: 24, borderWidth: 1, borderColor: colors.outlineVariant, padding: 12, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12 },
  art: { width: 76, height: 76, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  bookmark: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: -6, marginRight: -6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, flexWrap: 'wrap' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, height: 22, borderRadius: 11 },
  leftover: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, padding: 8, borderRadius: 12, backgroundColor: colors.surfaceContainerLow },
});
