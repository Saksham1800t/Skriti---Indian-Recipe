import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { M3BottomSheet } from '@/components/m3/M3BottomSheet';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { M3SegmentedBtn } from '@/components/m3/M3SegmentedBtn';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { Txt } from '@/components/shared/Txt';
import { colors, fonts } from '@/theme/m3Tokens';
import { formatNumber } from '@/utils/format';
import { convert, DENSITIES, type ConvUnit } from '@/utils/units';

const UNIT_LABEL: Record<ConvUnit, string> = { cup: 'Cups', g: 'Grams', tbsp: 'Tbsp' };

/** Offline Indian-kitchen converter: Cups <-> Grams <-> Tbsp using per-ingredient density (atta, besan, rice, ghee, paneer, sugar). */
export function UnitConverterModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [itemKey, setItemKey] = useState(DENSITIES[0].key);
  const [unit, setUnit] = useState<ConvUnit>('cup');
  const [raw, setRaw] = useState('1');
  const item = DENSITIES.find((d) => d.key === itemKey) ?? DENSITIES[0];
  const value = parseFloat(raw.replace(',', '.'));
  const result = useMemo(() => (isFinite(value) ? convert(item, value, unit) : null), [item, unit, value]);

  return (
    <M3BottomSheet visible={visible} onClose={onClose} heightFraction={0.7} title="Kitchen unit converter">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 4 }}>
        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>
          INGREDIENT
        </Txt>
        <View style={styles.chips}>
          {DENSITIES.map((d) => (
            <M3FilterChip key={d.key} label={d.label.replace(/ \(.*\)/, '')} selected={d.key === itemKey} leading={<IngredientIcon iconKey={d.iconKey} size={18} />} onPress={() => setItemKey(d.key)} />
          ))}
        </View>

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={{ marginTop: 18, marginBottom: 8 }}>
          I HAVE
        </Txt>
        <View style={styles.inputRow}>
          <TextInput value={raw} onChangeText={setRaw} keyboardType="decimal-pad" style={styles.input} selectTextOnFocus accessibilityLabel="Amount" />
          <View style={{ flex: 1 }}>
            <M3SegmentedBtn<ConvUnit> options={(['cup', 'g', 'tbsp'] as ConvUnit[]).map((u) => ({ value: u, label: UNIT_LABEL[u] }))} value={unit} onChange={setUnit} />
          </View>
        </View>

        <View style={styles.results}>
          {(['cup', 'g', 'tbsp'] as ConvUnit[]).map((u) => (
            <View key={u} style={[styles.result, u === unit && { backgroundColor: colors.primaryContainer }]}>
              <Txt variant="headlineSmall" color={u === unit ? colors.onPrimaryContainer : colors.primary}>
                {result ? (u === 'g' ? Math.round(result.g) : formatNumber(result[u])) : '-'}
              </Txt>
              <Txt variant="labelMedium" color={colors.onSurfaceVariant}>
                {UNIT_LABEL[u]}
              </Txt>
            </View>
          ))}
        </View>
        <Txt variant="bodySmall" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>
          1 cup = 240 ml = 16 tbsp. {item.label}: about {item.gramsPerCup} g per cup. Densities are averages - sift flours before measuring.
        </Txt>
      </ScrollView>
    </M3BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { width: 96, height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.outline, textAlign: 'center', fontFamily: fonts.bold, fontSize: 20, color: colors.onSurface },
  results: { flexDirection: 'row', gap: 10, marginTop: 18 },
  result: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 20, backgroundColor: colors.surfaceContainerLow },
});
