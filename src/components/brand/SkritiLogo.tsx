import React from 'react';
import { Text, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { colors, fonts } from '@/theme/m3Tokens';

interface MarkProps {
  size?: number;
}

/** Skriti emblem: terracotta squircle, kadhai bowl, saffron flame and a Jain leaf (assets/brand/skriti-logo-mark.svg). */
export function SkritiLogo({ size = 36 }: MarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel="Skriti logo">
      <Rect width={1024} height={1024} rx={232} fill={colors.primary} />
      <G>
        <Path d="M512 176C566 290 700 346 700 488C700 548 656 584 600 588L424 588C368 584 324 548 324 488C324 346 458 290 512 176Z" fill="#F5E2A7" />
        <Path d="M512 326C544 392 608 424 608 492C608 534 566 562 512 562C458 562 416 534 416 492C416 424 480 392 512 326Z" fill="#E7B84B" />
        <Path d="M708 292C802 282 866 334 866 424C782 436 716 392 708 292Z" fill="#81C995" />
        <Path d="M722 316C770 356 810 386 846 410" stroke="#1B6D38" strokeWidth={12} strokeLinecap="round" fill="none" />
        <Path d="M690 478C700 428 706 372 712 322" stroke="#81C995" strokeWidth={14} strokeLinecap="round" fill="none" />
        <Rect x={112} y={590} width={112} height={40} rx={20} fill="#FFF8F6" />
        <Rect x={800} y={590} width={112} height={40} rx={20} fill="#FFF8F6" />
        <Path d="M196 604H828C828 772 700 870 512 870C324 870 196 772 196 604Z" fill="#FFF8F6" />
        <Rect x={176} y={574} width={672} height={52} rx={26} fill="#F0DFD9" />
        <Path d="M286 668C296 736 352 786 420 806" stroke="#D8C2BC" strokeWidth={14} strokeLinecap="round" fill="none" />
      </G>
    </Svg>
  );
}

/** Header lockup: emblem, Fraunces "Skriti" wordmark and the "Indian Recipe Finder" subtitle. */
export function SkritiLockup({ size = 36 }: MarkProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <SkritiLogo size={size} />
      <View>
        <Text style={{ fontFamily: fonts.displayBold, fontSize: size * 0.62, lineHeight: size * 0.74, color: colors.primary }}>
          Skriti
        </Text>
        <Text style={{ fontFamily: fonts.semi, fontSize: 10, letterSpacing: 0.6, color: colors.onSurfaceVariant, textTransform: 'uppercase' }}>
          Indian Recipe Finder
        </Text>
      </View>
    </View>
  );
}
