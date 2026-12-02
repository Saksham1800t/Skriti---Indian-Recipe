import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  type SharedValue,
  withTiming,
} from 'react-native-reanimated';
import { M3BottomSheet } from '@/components/m3/M3BottomSheet';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { useApp } from '@/state/AppStore';
import { colors, fonts } from '@/theme/m3Tokens';
import { abortListening, speechAvailable, startListening, stopListening, useSpeechEvent } from '@/utils/speech';
import { matchIngredients } from '@/utils/matchText';
import { haptic } from '@/utils/haptics';

function Ring({ volume, delay, grow }: { volume: SharedValue<number>; delay: number; grow: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(t);
  }, [t]);
  const style = useAnimatedStyle(() => {
    const p = (t.value + delay) % 1;
    return { transform: [{ scale: 0.95 + p * (grow + volume.value * 0.9) }], opacity: (1 - p) * (0.35 + volume.value * 0.4) };
  });
  return <Animated.View style={[styles.ring, style]} />;
}

/**
 * Voice pantry input. Audio-reactive concentric ripples while listening, on-device recognition when
 * available, fuzzy alias matching on the transcript - plus a typed fallback that uses the same matcher.
 */
export function VoiceDictationModal() {
  const { voiceOpen, setVoiceOpen, aliasIndex, byId, isVisible, addToPantry, showToast, ingredients, popularity } = useApp();
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const volume = useSharedValue(0);
  const hint = useRef<string[]>([]);

  useEffect(() => {
    if (!voiceOpen) {
      abortListening();
      setListening(false);
      setTranscript('');
      setTyped('');
      setError(null);
      setSkipped(new Set());
    }
  }, [voiceOpen]);

  useSpeechEvent('start', () => setListening(true));
  useSpeechEvent('end', () => {
    setListening(false);
    volume.value = withTiming(0);
  });
  useSpeechEvent('result', (e: { results?: { transcript: string }[] }) => setTranscript(e.results?.[0]?.transcript ?? ''));
  useSpeechEvent('error', (e: { message?: string }) => {
    setListening(false);
    setError(e.message ?? 'Speech recognition failed');
  });
  useSpeechEvent('volumechange', (e: { value: number }) => {
    volume.value = withTiming(Math.max(0, Math.min(1, (e.value + 2) / 12)), { duration: 90 });
  });

  const text = [transcript, typed].filter(Boolean).join(', ');
  const matched = useMemo(() => matchIngredients(text, aliasIndex).map((id) => byId.get(id)).filter((i): i is NonNullable<typeof i> => !!i), [text, aliasIndex, byId]);
  const allowed = matched.filter((i) => isVisible(i) && !skipped.has(i.id));
  const blocked = matched.filter((i) => !isVisible(i)).length;

  const begin = async () => {
    setError(null);
    setTranscript('');
    if (!hint.current.length) {
      // bias the recogniser towards the 250 most-used ingredient names
      hint.current = [...ingredients].sort((a, b) => (popularity.get(b.id) ?? 0) - (popularity.get(a.id) ?? 0)).slice(0, 250).map((i) => i.display_name.split(' / ')[0]);
    }
    haptic.medium();
    const r = await startListening({ contextualStrings: hint.current });
    if (!r.ok) setError(r.reason ?? 'Voice input unavailable');
  };

  const commit = () => {
    const n = addToPantry(allowed.map((i) => i.id));
    haptic.success();
    showToast(blocked ? `Added ${n} items (${blocked} skipped - not allowed in this dietary mode)` : `Added ${n} spoken ingredients`);
    setVoiceOpen(false);
  };

  return (
    <M3BottomSheet visible={voiceOpen} onClose={() => setVoiceOpen(false)} heightFraction={0.78} title="Say what you have">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <View style={styles.micWrap}>
          {listening && (
            <>
              <Ring volume={volume} delay={0} grow={0.9} />
              <Ring volume={volume} delay={0.5} grow={1.3} />
            </>
          )}
          <M3Pressable
            onPress={() => (listening ? stopListening() : void begin())}
            style={[styles.mic, { backgroundColor: listening ? colors.primary : colors.primaryContainer }]}
            rippleColor={listening ? '#fff' : colors.primary}
            accessibilityLabel={listening ? 'Stop listening' : 'Start listening'}
            borderless
          >
            <MSIcon name={listening ? 'graphic_eq' : 'mic'} size={34} color={listening ? colors.onPrimary : colors.onPrimaryContainer} filled />
          </M3Pressable>
        </View>
        <Txt variant="labelLarge" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>
          {listening ? 'Listening...' : speechAvailable ? 'Tap the mic and list your ingredients' : 'Voice needs a development build - type below instead'}
        </Txt>
        <Txt variant="bodySmall" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 2 }}>
          Try: "paneer, tamatar, jeera, hari mirch and curd"
        </Txt>

        {error ? (
          <View style={styles.error}>
            <Txt variant="bodySmall" color={colors.onErrorContainer}>
              {error}
            </Txt>
          </View>
        ) : null}

        {transcript ? (
          <View style={styles.transcript}>
            <Txt variant="bodyMedium" style={{ fontFamily: fonts.medium }}>
              "{transcript}"
            </Txt>
          </View>
        ) : null}

        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder="Or type: aloo, jeera, tomato..."
          placeholderTextColor={colors.outline}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
        />

        {matched.length > 0 && (
          <View style={{ marginTop: 12 }}>
            <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>
              RECOGNISED ({allowed.length}) - tap to deselect
            </Txt>
            <View style={styles.chips}>
              {matched.map((ing) => (
                <M3FilterChip
                  key={ing.id}
                  label={ing.display_name}
                  selected={isVisible(ing) && !skipped.has(ing.id)}
                  variant={isVisible(ing) ? 'default' : 'error'}
                  leading={<IngredientIcon iconKey={ing.icon_key} size={18} opacity={isVisible(ing) ? 1 : 0.4} />}
                  onPress={() =>
                    setSkipped((prev) => {
                      const n = new Set(prev);
                      if (n.has(ing.id)) n.delete(ing.id);
                      else n.add(ing.id);
                      return n;
                    })
                  }
                />
              ))}
            </View>
            {blocked > 0 && (
              <Txt variant="bodySmall" color={colors.error} style={{ marginTop: 6 }}>
                {blocked} item{blocked > 1 ? 's' : ''} not allowed in the active dietary mode - skipped.
              </Txt>
            )}
          </View>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <M3Pressable
          disabled={allowed.length === 0}
          onPress={commit}
          style={[styles.cta, { opacity: allowed.length ? 1 : 0.4 }]}
          rippleColor="#fff"
          accessibilityRole="button"
        >
          <Txt variant="labelLarge" color={colors.onPrimary}>
            {allowed.length ? `Add ${allowed.length} to pantry` : 'Nothing recognised yet'}
          </Txt>
        </M3Pressable>
      </View>
    </M3BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingBottom: 16 },
  micWrap: { height: 150, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  ring: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primary },
  mic: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  transcript: { marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: colors.surfaceContainerLow },
  error: { marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: colors.errorContainer },
  input: { marginTop: 14, height: 52, borderRadius: 26, borderWidth: 1, borderColor: colors.outline, paddingHorizontal: 18, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { padding: 16, paddingTop: 8 },
  cta: { height: 52, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
