import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import Svg, { Circle } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { M3BottomSheet } from '@/components/m3/M3BottomSheet';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { CookedCelebration } from './CookedCelebration';
import { UnitConverterModal } from './UnitConverterModal';
import { getRecipeDetail } from '@/db/queries';
import type { RecipeDetail } from '@/db/types';
import { useApp } from '@/state/AppStore';
import { colors } from '@/theme/m3Tokens';
import { formatClock } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { cancelTimerNotification, configureNotifications, scheduleTimerNotification } from '@/utils/notifications';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING = 120;
const STROKE = 10;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

interface CookTimer {
  id: string;
  label: string;
  total: number;
  remaining: number;
  running: boolean;
  endAt: number;
  notifId: string | null;
  done: boolean;
}

function StepRing({ progress, label }: { progress: number; label: string }) {
  const p = useSharedValue(progress);
  useEffect(() => {
    p.value = withTiming(progress, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [p, progress]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - p.value) }));
  return (
    <View style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={RING} height={RING} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={colors.surfaceContainerHighest} strokeWidth={STROKE} fill="none" />
        <AnimatedCircle cx={RING / 2} cy={RING / 2} r={R} stroke={colors.primary} strokeWidth={STROKE} strokeLinecap="round" fill="none" strokeDasharray={CIRC} animatedProps={props} />
      </Svg>
      <Txt variant="headlineSmall" color={colors.primary}>
        {label}
      </Txt>
    </View>
  );
}

/**
 * Hands-free cooking: keeps the screen awake, big thumb-zone Next button, step progress ring, a bar of
 * simultaneous timers (each backed by a local notification) and an inline unit converter.
 */
export function CookingModeSheet() {
  const db = useSQLiteContext();
  const { cookingId, stopCooking, showToast } = useApp();
  const [detail, setDetail] = useState<RecipeDetail | null>(null);
  const [step, setStep] = useState(0);
  const [timers, setTimers] = useState<CookTimer[]>([]);
  const [converter, setConverter] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const timersRef = useRef<CookTimer[]>([]);
  timersRef.current = timers;
  const scroll = useRef<ScrollViewInstance>(null);

  // keep the screen awake only while cooking
  useEffect(() => {
    if (cookingId == null) return;
    // Keeping the screen awake is best-effort: a denied wake lock must never break cooking.
    let held = false;
    let closed = false;
    const release = () => Promise.resolve().then(() => deactivateKeepAwake('skriti-cooking')).catch(() => undefined);
    Promise.resolve()
      .then(() => activateKeepAwakeAsync('skriti-cooking'))
      .then(() => {
        held = true;
        if (closed) void release(); // sheet closed while the lock was still being acquired
      })
      .catch(() => undefined);
    void configureNotifications();
    return () => {
      closed = true;
      if (held) void release();
    };
  }, [cookingId]);

  useEffect(() => {
    if (cookingId == null) return;
    let live = true;
    setStep(0);
    setTimers([]);
    setCelebrate(false);
    getRecipeDetail(db, cookingId).then((d) => live && setDetail(d));
    return () => {
      live = false;
    };
  }, [db, cookingId]);

  // 1 Hz ticker for every running timer
  useEffect(() => {
    if (cookingId == null) return;
    const t = setInterval(() => {
      let finished: string | null = null;
      setTimers((prev) =>
        prev.map((tm) => {
          if (!tm.running) return tm;
          const remaining = Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000));
          if (remaining === 0 && !tm.done) {
            finished = tm.label;
            return { ...tm, remaining: 0, running: false, done: true };
          }
          return remaining === tm.remaining ? tm : { ...tm, remaining };
        }),
      );
      if (finished) {
        haptic.success();
        showToast(`Timer done: ${finished}`);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [cookingId, showToast]);

  const cancelAllTimers = useCallback(() => {
    timersRef.current.forEach((t) => void cancelTimerNotification(t.notifId));
    setTimers([]);
  }, []);

  const exit = useCallback(() => {
    cancelAllTimers();
    setCelebrate(false);
    stopCooking();
  }, [cancelAllTimers, stopCooking]);

  const addTimer = useCallback(async (label: string, secs: number) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const endAt = Date.now() + secs * 1000;
    const notifId = await scheduleTimerNotification('Skriti timer', `${label} is ready`, secs);
    setTimers((p) => [...p, { id, label, total: secs, remaining: secs, running: true, endAt, notifId, done: false }]);
    haptic.medium();
  }, []);

  const toggleTimer = useCallback(async (id: string) => {
    const tm = timersRef.current.find((t) => t.id === id);
    if (!tm) return;
    if (tm.running) {
      await cancelTimerNotification(tm.notifId);
      setTimers((p) => p.map((t) => (t.id === id ? { ...t, running: false, notifId: null } : t)));
    } else if (tm.remaining > 0) {
      const endAt = Date.now() + tm.remaining * 1000;
      const notifId = await scheduleTimerNotification('Skriti timer', `${tm.label} is ready`, tm.remaining);
      setTimers((p) => p.map((t) => (t.id === id ? { ...t, running: true, endAt, notifId } : t)));
    }
    haptic.tap();
  }, []);

  const removeTimer = useCallback((id: string) => {
    const tm = timersRef.current.find((t) => t.id === id);
    void cancelTimerNotification(tm?.notifId);
    setTimers((p) => p.filter((t) => t.id !== id));
  }, []);

  const steps = detail?.steps ?? [];
  const cur = steps[step];
  const last = step >= steps.length - 1;
  const stepTimerRunning = !!cur?.timer_secs && timers.some((t) => t.label === `Step ${cur.step}`);

  const go = (d: number) => {
    haptic.tap();
    const next = Math.max(0, Math.min(steps.length - 1, step + d));
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  return (
    <>
      <M3BottomSheet visible={cookingId != null} onClose={exit} heightFraction={1} bare backgroundColor={colors.surface}>
        {detail && cur ? (
          <View style={{ flex: 1, paddingTop: 44 }}>
            <View style={styles.top}>
              <M3Pressable borderless onPress={exit} style={styles.iconBtn} accessibilityLabel="Exit cooking mode" rippleColor={colors.onSurface}>
                <MSIcon name="close" size={24} />
              </M3Pressable>
              <View style={{ flex: 1 }}>
                <Txt variant="titleMedium" numberOfLines={1}>
                  {detail.title}
                </Txt>
                <Txt variant="labelMedium" color={colors.onSurfaceVariant}>
                  Screen stays awake while you cook
                </Txt>
              </View>
              <M3Pressable borderless onPress={() => setConverter(true)} style={styles.iconBtn} accessibilityLabel="Unit converter" rippleColor={colors.onSurface}>
                <MSIcon name="scale" size={24} color={colors.primary} />
              </M3Pressable>
            </View>

            {timers.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timerBar} style={{ flexGrow: 0 }}>
                {timers.map((t) => (
                  <View key={t.id} style={[styles.timer, t.done && { backgroundColor: colors.jainContainer }]}>
                    <M3Pressable borderless onPress={() => void toggleTimer(t.id)} style={styles.timerBtn} accessibilityLabel={t.running ? 'Pause timer' : 'Resume timer'} rippleColor={colors.primary}>
                      <MSIcon name={t.done ? 'check_circle' : t.running ? 'pause' : 'play_arrow'} size={20} color={t.done ? colors.jainSuccess : colors.primary} filled />
                    </M3Pressable>
                    <View>
                      <Txt variant="labelSmall" color={colors.onSurfaceVariant}>
                        {t.label}
                      </Txt>
                      <Txt variant="titleSmall" color={t.done ? colors.onJainContainer : colors.onSurface}>
                        {t.done ? 'Done!' : formatClock(t.remaining)}
                      </Txt>
                    </View>
                    <M3Pressable borderless onPress={() => removeTimer(t.id)} style={styles.timerBtn} accessibilityLabel="Remove timer" rippleColor={colors.onSurfaceVariant}>
                      <MSIcon name="close" size={16} color={colors.onSurfaceVariant} />
                    </M3Pressable>
                  </View>
                ))}
              </ScrollView>
            )}

            <ScrollView ref={scroll} contentContainerStyle={styles.stepBody} showsVerticalScrollIndicator={false}>
              <StepRing progress={(step + 1) / steps.length} label={`${step + 1}/${steps.length}`} />
              <Txt variant="labelLarge" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>
                STEP {cur.step}
              </Txt>
              <Txt variant="titleLarge" style={styles.stepText}>
                {cur.text}
              </Txt>
              {cur.timer_secs ? (
                <M3Pressable
                  disabled={stepTimerRunning}
                  onPress={() => void addTimer(`Step ${cur.step}`, cur.timer_secs as number)}
                  style={[styles.timerCta, stepTimerRunning && { opacity: 0.5 }]}
                  rippleColor={colors.onTertiaryContainer}
                  accessibilityRole="button"
                >
                  <MSIcon name="timer" size={22} color={colors.onTertiaryContainer} filled />
                  <Txt variant="labelLarge" color={colors.onTertiaryContainer}>
                    {stepTimerRunning ? 'Timer running' : `Start ${formatClock(cur.timer_secs)} timer`}
                  </Txt>
                </M3Pressable>
              ) : null}
              <M3Pressable onPress={() => void addTimer(`Timer ${timers.length + 1}`, 5 * 60)} style={styles.extraTimer} rippleColor={colors.primary}>
                <MSIcon name="add" size={18} color={colors.primary} />
                <Txt variant="labelMedium" color={colors.primary}>
                  Add a 5 min timer
                </Txt>
              </M3Pressable>
            </ScrollView>

            <View style={styles.nav}>
              <M3Pressable disabled={step === 0} onPress={() => go(-1)} style={[styles.back, step === 0 && { opacity: 0.35 }]} rippleColor={colors.primary} accessibilityLabel="Previous step">
                <MSIcon name="arrow_back" size={26} color={colors.primary} />
              </M3Pressable>
              <M3Pressable
                onPress={() => {
                  if (last) {
                    haptic.success();
                    setCelebrate(true);
                  } else go(1);
                }}
                style={styles.next}
                rippleColor="#fff"
                accessibilityRole="button"
                accessibilityLabel={last ? 'Finish cooking' : 'Next step'}
              >
                <Txt variant="titleMedium" color={colors.onPrimary} style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>
                  {last ? 'Finish - I cooked it!' : 'Next step'}
                </Txt>
                <MSIcon name={last ? 'celebration' : 'arrow_forward'} size={26} color={colors.onPrimary} filled />
              </M3Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.loading}>
            <Txt variant="bodyMedium" color={colors.onSurfaceVariant}>
              Preparing your recipe...
            </Txt>
          </View>
        )}
      </M3BottomSheet>
      <UnitConverterModal visible={converter} onClose={() => setConverter(false)} />
      <CookedCelebration visible={celebrate} detail={detail} onClose={exit} />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  timerBar: { gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 4, paddingRight: 8, height: 52, borderRadius: 26, backgroundColor: colors.tertiaryContainer },
  timerBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepBody: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  stepText: { textAlign: 'center', marginTop: 8, lineHeight: 34 },
  timerCta: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingHorizontal: 22, borderRadius: 26, backgroundColor: colors.tertiaryContainer, marginTop: 22 },
  extraTimer: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, marginTop: 12 },
  nav: { flexDirection: 'row', gap: 12, padding: 16, paddingBottom: 24 },
  back: { width: 68, height: 68, borderRadius: 34, borderWidth: 1.5, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center' },
  next: { flex: 1, height: 68, borderRadius: 34, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
