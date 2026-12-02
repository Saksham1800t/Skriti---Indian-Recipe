import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { AppBar } from '@/components/shared/AppBar';
import { IngredientIcon } from '@/components/shared/IngredientIcon';
import { MSIcon } from '@/components/shared/MSIcon';
import { Txt } from '@/components/shared/Txt';
import { M3Pressable } from '@/components/m3/M3Pressable';
import { M3SegmentedBtn } from '@/components/m3/M3SegmentedBtn';
import { M3Switch } from '@/components/m3/M3Switch';
import { loadSwapTable, recipeCount } from '@/db/queries';
import type { DietFilter } from '@/db/types';
import { useApp } from '@/state/AppStore';
import { colors } from '@/theme/m3Tokens';

function Card({ children, tone }: { children: React.ReactNode; tone?: 'jain' | 'vrat' }) {
  return (
    <View style={[styles.card, tone === 'jain' && { backgroundColor: colors.jainContainer, borderColor: 'transparent' }, tone === 'vrat' && { backgroundColor: colors.tertiaryContainer, borderColor: 'transparent' }]}>
      {children}
    </View>
  );
}

function SwitchRow({ icon, title, sub, value, onChange, variant }: { icon: string; title: string; sub: string; value: boolean; onChange: (v: boolean) => void; variant: 'jain' | 'vrat' }) {
  const fg = variant === 'jain' ? colors.onJainContainer : colors.onTertiaryContainer;
  return (
    <View style={styles.switchRow}>
      <View style={[styles.switchIcon, { backgroundColor: 'rgba(255,255,255,0.6)' }]}>
        <MSIcon name={icon} size={24} color={variant === 'jain' ? colors.jainSuccess : colors.tertiary} filled />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="titleSmall" color={fg}>
          {title}
        </Txt>
        <Txt variant="bodySmall" color={fg} style={{ opacity: 0.85 }}>
          {sub}
        </Txt>
      </View>
      <M3Switch value={value} onValueChange={onChange} variant={variant} accessibilityLabel={title} />
    </View>
  );
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { jainMode, vratMode, setJainMode, setVratMode, defaultDiet, setDefaultDiet, ingredients, assumedStaples, toggleStaple, excluded, byId, toggleExcluded } = useApp();
  const [swaps, setSwaps] = useState<Awaited<ReturnType<typeof loadSwapTable>>>([]);
  const [count, setCount] = useState(0);
  const [showSwaps, setShowSwaps] = useState(false);

  useEffect(() => {
    void loadSwapTable(db).then(setSwaps);
    void recipeCount(db).then(setCount);
  }, [db]);

  const staples = ingredients.filter((i) => i.is_pantry_staple);

  return (
    <View style={styles.screen}>
      <AppBar />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Txt variant="headlineSmall">Settings</Txt>

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          DIETARY SHIELD
        </Txt>
        <Card tone="jain">
          <SwitchRow icon="eco" title="Jain Mode" sub="No roots, onion, garlic, fungi, honey or non-veg. Hides them everywhere." value={jainMode} onChange={setJainMode} variant="jain" />
        </Card>
        <View style={{ height: 10 }} />
        <Card tone="vrat">
          <SwitchRow icon="celebration" title="Navratri / Vrat Mode" sub="Fasting-safe ingredients only: sabudana, kuttu, singhara, sendha namak, dairy, fruit." value={vratMode} onChange={setVratMode} variant="vrat" />
        </Card>
        <Txt variant="bodySmall" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>
          Enforced inside the database query - not just hidden in the UI. Turning a mode on also removes forbidden items from your pantry.
        </Txt>

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          DEFAULT DIET
        </Txt>
        <M3SegmentedBtn<DietFilter>
          options={[
            { value: 'veg', label: 'Veg only' },
            { value: 'veg_egg', label: 'Veg + egg' },
            { value: 'all', label: 'All' },
          ]}
          value={defaultDiet}
          onChange={setDefaultDiet}
        />

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          ASSUMED PANTRY STAPLES
        </Txt>
        <Card>
          <Txt variant="bodySmall" color={colors.onSurfaceVariant} style={{ marginBottom: 6 }}>
            Switched-on staples are assumed to be in your kitchen, so recipes never count them as missing.
          </Txt>
          {staples.map((s) => (
            <View key={s.id} style={styles.stapleRow}>
              <IngredientIcon iconKey={s.icon_key} size={26} />
              <Txt variant="bodyLarge" style={{ flex: 1 }}>
                {s.display_name}
              </Txt>
              <M3Switch value={assumedStaples.has(s.id)} onValueChange={() => toggleStaple(s.id)} accessibilityLabel={`Assume ${s.display_name}`} />
            </View>
          ))}
        </Card>

        {excluded.size > 0 && (
          <>
            <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
              EXCLUDED INGREDIENTS ({excluded.size})
            </Txt>
            <Card>
              {[...excluded].map((id) => {
                const ing = byId.get(id);
                return ing ? (
                  <View key={id} style={styles.stapleRow}>
                    <IngredientIcon iconKey={ing.icon_key} size={24} />
                    <Txt variant="bodyLarge" style={{ flex: 1 }}>
                      {ing.display_name}
                    </Txt>
                    <M3Pressable borderless onPress={() => toggleExcluded(id)} style={styles.rm} rippleColor={colors.error} accessibilityLabel={`Stop excluding ${ing.display_name}`}>
                      <MSIcon name="close" size={20} color={colors.error} />
                    </M3Pressable>
                  </View>
                ) : null;
              })}
            </Card>
          </>
        )}

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          JAIN SUBSTITUTION REFERENCE
        </Txt>
        <Card>
          <M3Pressable onPress={() => setShowSwaps((v) => !v)} rippleColor={colors.primary} style={styles.swapToggle} accessibilityRole="button">
            <MSIcon name="swap_horiz" size={22} color={colors.primary} />
            <Txt variant="titleSmall" color={colors.primary} style={{ flex: 1 }}>
              {showSwaps ? 'Hide swap table' : `Show ${swaps.length} deterministic swaps`}
            </Txt>
            <MSIcon name={showSwaps ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={22} color={colors.primary} />
          </M3Pressable>
          {showSwaps &&
            swaps.map((s) => (
              <View key={s.from_name} style={styles.swapRow}>
                <IngredientIcon iconKey={s.icon_key} size={24} />
                <View style={{ flex: 1 }}>
                  <Txt variant="labelLarge">
                    {s.from_name}
                    {s.to_name ? <Txt variant="labelLarge" color={colors.jainSuccess}>{`  →  ${s.to_name}`}</Txt> : null}
                  </Txt>
                  <Txt variant="bodySmall" color={colors.onSurfaceVariant}>
                    {s.swap_text}
                  </Txt>
                  {s.note ? (
                    <Txt variant="labelSmall" color={colors.outline}>
                      {s.note}
                    </Txt>
                  ) : null}
                </View>
              </View>
            ))}
        </Card>

        <Txt variant="labelMedium" color={colors.onSurfaceVariant} style={styles.label}>
          ABOUT
        </Txt>
        <Card>
          <View style={styles.about}>
            <MSIcon name="verified_user" size={22} color={colors.jainSuccess} filled />
            <Txt variant="bodyMedium" style={{ flex: 1 }}>
              100% offline. {count.toLocaleString('en-IN')} recipes and all matching live on your device - no accounts, no AI, no network calls.
            </Txt>
          </View>
          <Txt variant="labelSmall" color={colors.outline} style={{ marginTop: 10 }}>
            Indian recipes adapted from Archana's Kitchen data; global dishes from the Food.com recipe collection. Voice input uses on-device speech recognition where your phone supports it.
          </Txt>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  label: { marginTop: 24, marginBottom: 8 },
  card: { padding: 14, borderRadius: 24, backgroundColor: colors.surfaceContainerLowest, borderWidth: 1, borderColor: colors.outlineVariant },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stapleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  rm: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  swapToggle: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, borderRadius: 12 },
  swapRow: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
  about: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
