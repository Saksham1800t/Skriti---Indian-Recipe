import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { SkritiLockup } from '@/components/brand/SkritiLogo';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { MSIcon } from './MSIcon';
import { Txt } from './Txt';
import { useApp } from '@/state/AppStore';
import { colors } from '@/theme/m3Tokens';
import { haptic } from '@/utils/haptics';

/** Dismissible M3 status chip: shows the active dietary shield; tap the x to switch the mode off. */
function ModeChip({ label, bg, fg, onDismiss }: { label: string; bg: string; fg: string; onDismiss: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} layout={LinearTransition.springify().damping(18)}>
      <M3Pressable
        rippleColor={fg}
        onPress={() => {
          haptic.tap();
          onDismiss();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}. Tap to turn off`}
        style={[styles.chip, { backgroundColor: bg }]}
      >
        <View style={styles.chipInner}>
          <MSIcon name={label.startsWith('Jain') ? 'eco' : 'celebration'} size={16} color={fg} filled />
          <Txt variant="labelMedium" color={fg}>
            {label}
          </Txt>
          <MSIcon name="close" size={14} color={fg} />
        </View>
      </M3Pressable>
    </Animated.View>
  );
}

/** Top app bar: Skriti lockup + active dietary shield chips. */
export function AppBar({ trailing }: { trailing?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { jainMode, vratMode, setJainMode, setVratMode } = useApp();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <SkritiLockup size={38} />
      <View style={styles.right}>
        {jainMode && <ModeChip label="Jain Mode ON" bg={colors.jainContainer} fg={colors.onJainContainer} onDismiss={() => setJainMode(false)} />}
        {vratMode && <ModeChip label="Vrat Mode ON" bg={colors.tertiaryContainer} fg={colors.onTertiaryContainer} onDismiss={() => setVratMode(false)} />}
        {trailing}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10, backgroundColor: colors.surface },
  right: { alignItems: 'flex-end', gap: 6 },
  chip: { height: 30, borderRadius: 8 },
  chipInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10 },
});
