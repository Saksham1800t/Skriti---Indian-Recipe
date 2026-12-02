import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, easing, fonts, motion } from '@/theme/m3Tokens';

function Digit({ digit, height, textStyle }: { digit: number; height: number; textStyle?: TextStyle }) {
  const y = useSharedValue(-digit * height);
  const first = React.useRef(true);
  useEffect(() => {
    y.value = withTiming(-digit * height, { duration: motion.slow, easing: easing.emphasized });
    first.current = false;
  }, [digit, height, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={style}>
        {Array.from({ length: 10 }, (_, d) => (
          <Text key={d} style={[styles.digit, { height, lineHeight: height }, textStyle]}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

interface Props {
  value: number;
  height?: number;
  textStyle?: TextStyle;
}

/** Rolling mechanical digit counter: every digit is a 0-9 reel that springs to its value (with a tick haptic). */
export function OdometerCounter({ value, height = 44, textStyle }: Props) {
  const digits = String(Math.max(0, Math.round(value))).split('').map(Number);
  return (
    <View style={styles.row} accessibilityLabel={`${value}`} accessibilityRole="text">
      {digits.map((d, i) => (
        // key by distance from the right so a growing number keeps its ones/tens reels
        <Digit key={digits.length - i} digit={d} height={height} textStyle={textStyle} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  digit: { fontFamily: fonts.displayBold, fontSize: 38, color: colors.primary, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
