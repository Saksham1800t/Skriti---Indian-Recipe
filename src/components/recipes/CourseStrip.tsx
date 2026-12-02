import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { M3FilterChip } from '@/components/m3/M3FilterChip';
import { MSIcon } from '@/components/shared/MSIcon';
import { colors } from '@/theme/m3Tokens';

/** Course values as stored in the database, with the label and icon shown in the strip. */
export const COURSES: { value: string | null; label: string; icon: string }[] = [
  { value: null, label: 'All', icon: 'restaurant' },
  { value: 'Breakfast', label: 'Breakfast', icon: 'breakfast_dining' },
  { value: 'Main Course', label: 'Main', icon: 'rice_bowl' },
  { value: 'Snack', label: 'Snack', icon: 'bakery_dining' },
  { value: 'Dessert', label: 'Dessert', icon: 'icecream' },
  { value: 'Side', label: 'Side', icon: 'eco' },
  { value: 'Beverage', label: 'Drinks', icon: 'local_cafe' },
];

/** "What are we cooking?" strip: single-select course chips. The icon slot shows a check when selected. */
export function CourseStrip({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {COURSES.map((c) => {
        const selected = c.value === value;
        return (
          <M3FilterChip
            key={c.label}
            label={c.label}
            selected={selected}
            leading={<MSIcon name={c.icon} size={18} color={selected ? colors.onSecondaryContainer : colors.onSurfaceVariant} filled={selected} />}
            onPress={() => onChange(c.value)}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingRight: 8 },
});
