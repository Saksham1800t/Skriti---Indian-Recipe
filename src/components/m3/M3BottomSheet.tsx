import React, { useCallback, useEffect, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, easing, springs, type as ty } from '@/theme/m3Tokens';
import { MSIcon } from '@/components/shared/MSIcon';
import { M3Pressable } from './M3Pressable';

interface Props {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Fraction of the window height (0-1). 1 = full-screen sheet with no drag handle gap. */
  heightFraction?: number;
  title?: string;
  /** Hide the drag handle + title bar when the content renders its own header. */
  bare?: boolean;
  backgroundColor?: string;
}

function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return h;
}

/**
 * M3 modal bottom sheet: 28dp top radius, spring-in, scrim fade, drag-handle gesture dismiss
 * (swipe down past 120dp or fling) and Android back-button support.
 */
export function M3BottomSheet({ visible, onClose, children, heightFraction = 0.9, title, bare, backgroundColor = colors.surface }: Props) {
  const { height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const kb = useKeyboardHeight();
  const sheetPct = `${Math.round(heightFraction * 100)}%` as `${number}%`;
  // measured at layout time: the real container height differs from the window height on Android
  // (translucent status bar / nav bar) and in browsers, so never derive it from useWindowDimensions.
  const [measuredH, setMeasuredH] = useState(0);
  const sheetH = measuredH || Math.round(winH * heightFraction);
  const [mounted, setMounted] = useState(visible);
  const ty_ = useSharedValue(winH);
  const scrim = useSharedValue(0);

  const unmount = useCallback(() => setMounted(false), []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      ty_.value = winH;
      ty_.value = withSpring(0, springs.sheet);
      scrim.value = withTiming(1, { duration: 260, easing: easing.emphasized });
    } else if (mounted) {
      scrim.value = withTiming(0, { duration: 200 });
      ty_.value = withTiming(sheetH, { duration: 240, easing: easing.emphasizedAccelerate }, (done) => {
        if (done) runOnJS(unmount)();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      ty_.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        runOnJS(onClose)();
      } else {
        ty_.value = withSpring(0, springs.sheet);
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ty_.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value * 0.4 }));

  if (!mounted) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, scrimStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss" />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            { height: sheetPct, backgroundColor, marginBottom: kb, paddingBottom: kb ? 0 : insets.bottom },
            heightFraction >= 1 && { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
            sheetStyle,
          ]}
          onLayout={(e) => setMeasuredH(e.nativeEvent.layout.height)}
        >
          {!bare && (
            <GestureDetector gesture={pan}>
              <View collapsable={false}>
                <View style={styles.handleWrap}>
                  <View style={styles.handle} />
                </View>
                {title ? (
                  <View style={styles.titleRow}>
                    <Text style={[ty.titleLarge, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>
                      {title}
                    </Text>
                    <M3Pressable onPress={onClose} borderless style={styles.close} accessibilityLabel="Close" rippleColor={colors.onSurfaceVariant}>
                      <MSIcon name="close" size={22} color={colors.onSurfaceVariant} />
                    </M3Pressable>
                  </View>
                ) : null}
              </View>
            </GestureDetector>
          )}
          <View style={{ flex: 1 }}>{children}</View>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  handleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  handle: { width: 32, height: 4, borderRadius: 2, backgroundColor: colors.outlineVariant },
  titleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 8 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
