import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
  Extrapolation,
} from 'react-native-reanimated';
import { M3BottomSheet } from '@/components/m3/M3BottomSheet';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { rankRecipes } from '@/db/queries';
import type { RankedRecipe } from '@/db/types';
import { useApp } from '@/state/AppStore';
import { colors, springs } from '@/theme/m3Tokens';
import { formatMinutes } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { cuisineLabel, recipeArt } from '@/utils/recipeArt';

interface CardProps {
  recipe: RankedRecipe;
  depth: number; // 0 = top
  command: { dir: 1 | -1; nonce: number } | null;
  hasPantry: boolean;
  onSwiped: (dir: 1 | -1) => void;
}

function DeckCard({ recipe, depth, command, hasPantry, onSwiped }: CardProps) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const crossed = useSharedValue(0);
  const isTop = depth === 0;
  const threshold = width * 0.28;
  const art = recipeArt(recipe.cuisine, recipe.course, !!recipe.is_jain, recipe.title);

  const finish = useCallback((dir: 1 | -1) => onSwiped(dir), [onSwiped]);

  const pan = Gesture.Pan()
    .enabled(isTop)
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY * 0.35;
      const over = Math.abs(e.translationX) > threshold ? 1 : 0;
      if (over !== crossed.value) {
        crossed.value = over;
        if (over) runOnJS(haptic.tick)();
      }
    })
    .onEnd((e) => {
      const dir: 1 | -1 = x.value + e.velocityX * 0.12 >= 0 ? 1 : -1;
      const fling = Math.abs(e.velocityX) > 1000;
      if (fling) {
        // velocity-driven exit: decay carries the card off-screen
        x.value = withDecay({ velocity: dir * Math.max(Math.abs(e.velocityX), 1800), clamp: [-width * 1.6, width * 1.6] }, (done) => {
          if (done) runOnJS(finish)(dir);
        });
      } else if (Math.abs(x.value) > threshold) {
        x.value = withSpring(dir * width * 1.6, { damping: 22, stiffness: 160, velocity: e.velocityX }, (done) => {
          if (done) runOnJS(finish)(dir);
        });
      } else {
        x.value = withSpring(0, springs.snappy);
        y.value = withSpring(0, springs.snappy);
      }
    });

  // programmatic swipes from the Skip / Save buttons
  useEffect(() => {
    if (!isTop || !command) return;
    x.value = withSpring(command.dir * width * 1.6, { damping: 20, stiffness: 140 }, (done) => {
      if (done) runOnJS(finish)(command.dir);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.nonce]);

  const cardStyle = useAnimatedStyle(() => {
    if (!isTop) {
      return { transform: [{ translateX: 0 }, { translateY: depth * 22 }, { scale: 1 - depth * 0.05 }, { rotate: '0deg' }], opacity: 1 };
    }
    // opacity is set explicitly: a card promoted from depth 1 must not keep its old value
    return { opacity: 1, transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1 }, { rotate: `${(x.value / width) * 18}deg` }] };
  });
  const saveStamp = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, threshold], [0, 1], Extrapolation.CLAMP) }));
  const skipStamp = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-threshold, 0], [1, 0], Extrapolation.CLAMP) }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, { zIndex: 10 - depth }, cardStyle]}>
        <View style={[styles.art, { backgroundColor: art.bg }]}>
          <MSIcon name={art.icon} size={96} color={art.tint} filled />
        </View>
        <View style={styles.cardBody}>
          <Txt variant="headlineSmall" numberOfLines={3}>
            {recipe.title}
          </Txt>
          <View style={styles.meta}>
            <MSIcon name="schedule" size={16} color={colors.onSurfaceVariant} />
            <Txt variant="labelLarge" color={colors.onSurfaceVariant}>
              {formatMinutes(recipe.prep_cook_mins)} • {cuisineLabel(recipe.cuisine)}
            </Txt>
          </View>
          <View style={styles.badges}>
            {recipe.is_jain ? <Tag icon="eco" text="Jain" bg={colors.jainContainer} fg={colors.onJainContainer} /> : null}
            {recipe.is_vrat ? <Tag icon="celebration" text="Vrat" bg={colors.tertiaryContainer} fg={colors.onTertiaryContainer} /> : null}
            {hasPantry ? (
              recipe.missing_count <= 0 ? (
                <Tag icon="check_circle" text="Ready to cook" bg={colors.jainContainer} fg={colors.onJainContainer} />
              ) : (
                <Tag text={`Missing ${recipe.missing_count}`} bg={colors.tertiaryContainer} fg={colors.onTertiaryContainer} />
              )
            ) : null}
          </View>
          {recipe.leftover_next_dish ? (
            <Txt variant="bodySmall" color={colors.onSurfaceVariant} numberOfLines={2} style={{ marginTop: 10 }}>
              Tomorrow: {recipe.leftover_next_dish}
            </Txt>
          ) : null}
        </View>
        {isTop && (
          <>
            <Animated.View style={[styles.stamp, styles.saveStamp, saveStamp]}>
              <Txt variant="headlineSmall" color={colors.jainSuccess} style={{ letterSpacing: 2 }}>
                SAVE
              </Txt>
            </Animated.View>
            <Animated.View style={[styles.stamp, styles.skipStamp, skipStamp]}>
              <Txt variant="headlineSmall" color={colors.primary} style={{ letterSpacing: 2 }}>
                SKIP
              </Txt>
            </Animated.View>
          </>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

function Tag({ icon, text, bg, fg }: { icon?: string; text: string; bg: string; fg: string }) {
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      {icon ? <MSIcon name={icon} size={14} color={fg} filled /> : null}
      <Txt variant="labelSmall" color={fg}>
        {text}
      </Txt>
    </View>
  );
}

/** Tinder-style deck of your best-matching dishes: swipe right to save, left to skip. */
export function SwipeDeckModal() {
  const db = useSQLiteContext();
  const { deckOpen, setDeckOpen, baseFilters, stapleIds, saved, toggleSaved, openRecipe, startCooking, pantry } = useApp();
  const [queue, setQueue] = useState<RankedRecipe[]>([]);
  const [idx, setIdx] = useState(0);
  const [command, setCommand] = useState<{ dir: 1 | -1; nonce: number } | null>(null);
  const [stats, setStats] = useState({ saved: 0, skipped: 0 });

  useEffect(() => {
    if (!deckOpen) return;
    let live = true;
    setIdx(0);
    setStats({ saved: 0, skipped: 0 });
    setCommand(null);
    rankRecipes(db, { ...baseFilters, limit: 40, offset: 0, missing: 'all' }, stapleIds).then((rows) => {
      if (live) setQueue(rows.filter((r) => !saved.has(r.id)));
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckOpen]);

  const top = queue[idx];

  const onSwiped = useCallback(
    (dir: 1 | -1) => {
      const r = queue[idx];
      if (!r) return;
      if (dir === 1) {
        if (!saved.has(r.id)) toggleSaved(r.id);
        setStats((s) => ({ ...s, saved: s.saved + 1 }));
      } else {
        haptic.tap();
        setStats((s) => ({ ...s, skipped: s.skipped + 1 }));
      }
      setCommand(null);
      setIdx((i) => i + 1);
    },
    [idx, queue, saved, toggleSaved],
  );

  const swipe = (dir: 1 | -1) => setCommand({ dir, nonce: Date.now() });
  const visible = queue.slice(idx, idx + 3);

  return (
    <M3BottomSheet visible={deckOpen} onClose={() => setDeckOpen(false)} heightFraction={1} bare backgroundColor={colors.surfaceContainerLow}>
      <View style={{ flex: 1, paddingTop: 44 }}>
        <View style={styles.header}>
          <M3Pressable borderless onPress={() => setDeckOpen(false)} style={styles.closeBtn} accessibilityLabel="Close deck" rippleColor={colors.onSurface}>
            <MSIcon name="close" size={24} />
          </M3Pressable>
          <View style={{ flex: 1 }}>
            <Txt variant="titleLarge">Swipe deck</Txt>
            <Txt variant="labelMedium" color={colors.onSurfaceVariant}>
              Right to save • Left to skip
            </Txt>
          </View>
          <Txt variant="labelLarge" color={colors.primary}>
            {Math.min(idx + 1, queue.length)}/{queue.length}
          </Txt>
        </View>

        <View style={styles.stage}>
          {top ? (
            [...visible].reverse().map((r) => {
              const depth = visible.indexOf(r);
              return <DeckCard key={r.id} recipe={r} depth={depth} command={depth === 0 ? command : null} hasPantry={pantry.size > 0} onSwiped={onSwiped} />;
            })
          ) : (
            <View style={styles.empty}>
              <MSIcon name="celebration" size={56} color={colors.primary} filled />
              <Txt variant="headlineSmall" style={{ marginTop: 12 }}>
                You are all caught up
              </Txt>
              <Txt variant="bodyMedium" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 6 }}>
                Saved {stats.saved} • Skipped {stats.skipped}. Add more pantry items for fresh ideas.
              </Txt>
            </View>
          )}
        </View>

        {top ? (
          <View style={styles.actions}>
            <M3Pressable onPress={() => swipe(-1)} style={[styles.round, { backgroundColor: colors.surfaceContainerHighest }]} rippleColor={colors.primary} accessibilityLabel="Skip" borderless>
              <MSIcon name="close" size={30} color={colors.primary} />
            </M3Pressable>
            <M3Pressable
              onPress={() => {
                const id = top.id;
                setDeckOpen(false);
                setTimeout(() => openRecipe(id), 260);
              }}
              style={[styles.round, styles.mid, { backgroundColor: colors.primary }]}
              rippleColor="#fff"
              accessibilityLabel="Open recipe"
              borderless
            >
              <MSIcon name="menu_book_2" size={28} color={colors.onPrimary} filled />
            </M3Pressable>
            <M3Pressable
              onPress={() => {
                const id = top.id;
                setDeckOpen(false);
                setTimeout(() => startCooking(id), 260);
              }}
              style={[styles.round, { backgroundColor: colors.tertiaryContainer }]}
              rippleColor={colors.onTertiaryContainer}
              accessibilityLabel="Cook now"
              borderless
            >
              <MSIcon name="play_arrow" size={30} color={colors.onTertiaryContainer} filled />
            </M3Pressable>
            <M3Pressable onPress={() => swipe(1)} style={[styles.round, { backgroundColor: colors.jainContainer }]} rippleColor={colors.jainSuccess} accessibilityLabel="Save" borderless>
              <MSIcon name="favorite" size={28} color={colors.jainSuccess} filled />
            </M3Pressable>
          </View>
        ) : null}
      </View>
    </M3BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  card: { position: 'absolute', width: '88%', maxWidth: 380, backgroundColor: colors.surfaceContainerLowest, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: colors.outlineVariant, elevation: 6, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  art: { height: 180, alignItems: 'center', justifyContent: 'center' },
  cardBody: { padding: 18 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, height: 24, borderRadius: 12 },
  stamp: { position: 'absolute', top: 24, borderWidth: 4, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2, backgroundColor: 'rgba(255,255,255,0.85)' },
  saveStamp: { left: 18, borderColor: colors.jainSuccess, transform: [{ rotate: '-14deg' }] },
  skipStamp: { right: 18, borderColor: colors.primary, transform: [{ rotate: '14deg' }] },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 20, paddingBottom: 32 },
  round: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  mid: { width: 68, height: 68, borderRadius: 34 },
  empty: { alignItems: 'center', paddingHorizontal: 32 },
});
