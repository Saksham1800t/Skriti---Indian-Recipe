import React, { useEffect, useMemo, useState } from 'react';
import { Image, Modal, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import type { RecipeDetail } from '@/db/types';
import { addJournalEntry } from '@/db/userStore';
import { useApp } from '@/state/AppStore';
import { colors } from '@/theme/m3Tokens';
import { formatINR } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { cuisineLabel } from '@/utils/recipeArt';

const CONFETTI = [colors.primary, colors.saffron, colors.leaf, colors.jainSuccess, '#E7B84B', colors.primaryContainer];

function Bit({ i }: { i: number }) {
  const y = useSharedValue(-20);
  const o = useSharedValue(1);
  const x = 8 + ((i * 53) % 84);
  useEffect(() => {
    y.value = withDelay((i % 8) * 70, withTiming(220, { duration: 1500, easing: Easing.out(Easing.quad) }));
    o.value = withDelay((i % 8) * 70 + 900, withTiming(0, { duration: 600 }));
  }, [i, o, y]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }, { rotate: `${y.value * 1.4}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', left: `${x}%`, top: 0, width: 8, height: 8, borderRadius: 2, backgroundColor: CONFETTI[i % CONFETTI.length] }, style]} />;
}

interface Props {
  visible: boolean;
  detail: RecipeDetail | null;
  onClose: () => void;
}

type Rating = 'nailed_it' | 'more_spice';

/**
 * "Cooked It!" dialog: confetti, rating, optional photo. Saving logs to cooked_journal, adds the rescued
 * ingredient count and rupee savings (from the pantry items the dish used) and stamps the regional passport.
 */
export function CookedCelebration({ visible, detail, onClose }: Props) {
  const db = useSQLiteContext();
  const { pantry, expiring, assumedStaples, showToast, bump } = useApp();
  const [rating, setRating] = useState<Rating>('nailed_it');
  const [photo, setPhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setRating('nailed_it');
      setPhoto(null);
      setSaving(false);
      haptic.success();
    }
  }, [visible]);

  const used = useMemo(() => {
    if (!detail) return { count: 0, inr: 0 };
    const tracked = detail.ingredients.filter((i) => !i.is_pantry_staple && !assumedStaples.has(i.ingredient_id) && pantry.has(i.ingredient_id));
    // pantry items flagged "use soon" count double - cooking them is the real rescue
    const inr = tracked.reduce((s, i) => s + i.avg_cost_inr * (expiring.has(i.ingredient_id) ? 1.5 : 1), 0);
    return { count: tracked.length, inr };
  }, [assumedStaples, detail, expiring, pantry]);

  const pick = async (camera: boolean) => {
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Permission needed to add a photo');
        return;
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [4, 3] };
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
    } catch {
      showToast('Could not open the camera / gallery');
    }
  };

  const persistPhoto = (uri: string | null): string | null => {
    if (!uri) return null;
    try {
      const dir = new Directory(Paths.document, 'journal');
      dir.create({ idempotent: true });
      const src = new File(uri);
      src.copy(dir);
      return new File(dir, src.name).uri;
    } catch {
      return uri;
    }
  };

  const save = async () => {
    if (!detail || saving) return;
    setSaving(true);
    const before = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM cooked_journal WHERE cuisine = ?', [detail.cuisine]);
    await addJournalEntry(db, {
      recipe_id: detail.id,
      recipe_title: detail.title,
      cuisine: detail.cuisine,
      photo_uri: persistPhoto(photo),
      rating,
      rescued_count: used.count,
      saved_inr: Math.round(used.inr),
    });
    haptic.success();
    bump();
    showToast(
      (before?.n ?? 0) === 0
        ? `Passport stamp unlocked: ${cuisineLabel(detail.cuisine)}!`
        : used.count > 0
          ? `Logged! ${used.count} ingredients rescued, about ${formatINR(used.inr)} saved`
          : 'Logged in your cooking journal',
    );
    onClose();
  };

  if (!visible || !detail) return null;
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.card}>
          <View style={styles.confetti} pointerEvents="none">
            {Array.from({ length: 22 }, (_, i) => (
              <Bit key={i} i={i} />
            ))}
          </View>
          <View style={styles.trophy}>
            <MSIcon name="celebration" size={36} color={colors.onTertiaryContainer} filled />
          </View>
          <Txt variant="headlineSmall" style={{ textAlign: 'center' }}>
            Cooked it!
          </Txt>
          <Txt variant="bodyMedium" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 2 }}>
            {detail.title}
          </Txt>

          {used.count > 0 && (
            <View style={styles.rescue}>
              <MSIcon name="savings" size={20} color={colors.onJainContainer} filled />
              <Txt variant="labelLarge" color={colors.onJainContainer}>
                Food rescue: {used.count} ingredient{used.count > 1 ? 's' : ''} used • about {formatINR(used.inr)} saved
              </Txt>
            </View>
          )}

          <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={{ marginTop: 16, marginBottom: 8 }}>
            HOW DID IT TURN OUT?
          </Txt>
          <View style={styles.row}>
            <M3FilterChip label="Nailed it!" selected={rating === 'nailed_it'} variant="jain" onPress={() => setRating('nailed_it')} />
            <M3FilterChip label="Needs more spice" selected={rating === 'more_spice'} onPress={() => setRating('more_spice')} />
          </View>

          <View style={styles.photoRow}>
            {photo ? <Image source={{ uri: photo }} style={styles.photo} /> : null}
            <M3Pressable onPress={() => void pick(true)} style={styles.photoBtn} rippleColor={colors.primary} accessibilityLabel="Take a photo">
              <MSIcon name="photo_camera" size={20} color={colors.primary} />
              <Txt variant="labelMedium" color={colors.primary}>
                Camera
              </Txt>
            </M3Pressable>
            <M3Pressable onPress={() => void pick(false)} style={styles.photoBtn} rippleColor={colors.primary} accessibilityLabel="Pick a photo">
              <MSIcon name="photo_library" size={20} color={colors.primary} />
              <Txt variant="labelMedium" color={colors.primary}>
                Gallery
              </Txt>
            </M3Pressable>
          </View>

          <M3Pressable onPress={() => void save()} style={styles.save} rippleColor="#fff" accessibilityRole="button">
            <Txt variant="labelLarge" color={colors.onPrimary}>
              Save to my journal
            </Txt>
          </M3Pressable>
          <M3Pressable onPress={onClose} style={styles.skip} rippleColor={colors.primary}>
            <Txt variant="labelLarge" color={colors.primary}>
              Skip
            </Txt>
          </M3Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, backgroundColor: colors.surfaceContainerLow, borderRadius: 28, padding: 24, overflow: 'hidden' },
  confetti: { ...StyleSheet.absoluteFill },
  trophy: { alignSelf: 'center', width: 68, height: 68, borderRadius: 34, backgroundColor: colors.tertiaryContainer, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  rescue: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, padding: 12, borderRadius: 16, backgroundColor: colors.jainContainer },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  photo: { width: 52, height: 52, borderRadius: 12 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.outline },
  save: { height: 52, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  skip: { height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
