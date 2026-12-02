import { useEffect, useRef, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useApp } from './AppStore';
import { bestUnlockIngredient, countReady, rankRecipes } from '@/db/queries';
import type { RankFilters, RankedRecipe, UnlockSuggestion } from '@/db/types';

/** Re-runs the deterministic ranking query whenever filters, pantry or dietary mode change (debounced 60ms). */
export function useRecipeFeed(overrides: Partial<RankFilters>, enabled = true) {
  const db = useSQLiteContext();
  const { ready, baseFilters, stapleIds, version } = useApp();
  const [rows, setRows] = useState<RankedRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [ms, setMs] = useState(0);
  const seq = useRef(0);
  const key = JSON.stringify(overrides);

  useEffect(() => {
    if (!ready || !enabled) return;
    const my = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const f: RankFilters = { ...baseFilters, ...overrides };
      const t0 = Date.now();
      const result = await rankRecipes(db, f, stapleIds);
      if (my === seq.current) {
        setRows(result);
        setMs(Date.now() - t0);
        setLoading(false);
      }
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, ready, enabled, baseFilters, stapleIds, version, key]);

  return { rows, loading, ms };
}

/** Ready-now / almost-ready counts and the best "+1 ingredient" suggestion for the current pantry. */
export function usePantryInsights() {
  const db = useSQLiteContext();
  const { ready, baseFilters, stapleIds, version } = useApp();
  const [counts, setCounts] = useState({ ready: 0, almost: 0 });
  const [unlock, setUnlock] = useState<UnlockSuggestion | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!ready) return;
    const my = ++seq.current;
    const t = setTimeout(async () => {
      const [c, u] = await Promise.all([countReady(db, baseFilters, stapleIds), bestUnlockIngredient(db, baseFilters, stapleIds)]);
      if (my === seq.current) {
        setCounts(c);
        setUnlock(u);
      }
    }, 80);
    return () => clearTimeout(t);
  }, [db, ready, baseFilters, stapleIds, version]);

  return { counts, unlock };
}
