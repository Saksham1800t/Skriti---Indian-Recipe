import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from './Txt';
import { useApp } from '@/state/AppStore';
import { colors } from '@/theme/m3Tokens';

/** M3 snackbar: an inverse-surface pill that rises from the bottom, above the nav bar. */
export function ToastHost() {
  const { toast, toastLift } = useApp();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: 96 + insets.bottom + toastLift }]}>
      <Animated.View key={toast.id} entering={FadeInDown.springify().damping(16)} exiting={FadeOutDown.duration(180)} style={styles.snack}>
        <Txt variant="bodyMedium" color="#FFEDE6" style={{ textAlign: 'center' }}>
          {toast.message}
        </Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 100 },
  snack: { backgroundColor: '#3A2E2A', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 420, elevation: 8 },
});
