import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { DietFilter, Ingredient, RankFilters, SavedRow } from '@/db/types';
import { loadAliases, loadIngredients, loadPopularity, loadStapleIds } from '@/db/queries';
import {
  addExcluded,
  addPantry,
  loadExcluded,
  loadPantry,
  loadSaved,
  loadSettings,
  removeExcluded,
  removePantry,
  replacePantry,
  saveRecipe,
  setExpiring as dbSetExpiring,
  setSetting,
  unsaveRecipe,
} from '@/db/userStore';
import { buildAliasIndex, type AliasIndex } from '@/utils/matchText';
import { haptic } from '@/utils/haptics';

export type PresetKey = 'hostel' | 'full_home' | 'pure_jain' | 'vrat';

/** Quick Kitchen Profiles from the prototype, expressed as canonical ingredient names. */
export const PRESETS: Record<PresetKey, { label: string; icon: string; items: string[]; mode?: 'jain' | 'vrat' }> = {
  hostel: { label: 'Hostel Basic', icon: 'backpack', items: ['bread', 'cheese', 'butter', 'tomato', 'capsicum', 'oregano', 'pasta', 'milk'] },
  full_home: {
    label: 'Full Home Kitchen',
    icon: 'home',
    items: ['paneer', 'tomato', 'capsicum', 'onion', 'garlic', 'ginger', 'potato', 'peas', 'butter', 'fresh_cream', 'cashews', 'garam_masala', 'kasuri_methi', 'curd', 'rice', 'atta', 'toor_dal', 'green_chili', 'coriander', 'lemon'],
  },
  pure_jain: {
    label: 'Pure Jain Pantry',
    icon: 'eco',
    mode: 'jain',
    items: ['paneer', 'tomato', 'capsicum', 'butter', 'cashews', 'raw_banana', 'lauki', 'peas', 'pav_bhaji_masala', 'bread', 'lemon', 'hing', 'curd', 'besan', 'green_chili', 'coriander'],
  },
  vrat: {
    label: 'Navratri Vrat',
    icon: 'celebration',
    mode: 'vrat',
    items: ['sabudana', 'potato', 'curd', 'peanuts', 'green_chili', 'lemon', 'coriander', 'kuttu', 'paneer', 'butter', 'milk', 'sugar'],
  },
};

interface Toast {
  id: number;
  message: string;
}

export interface AppContextValue {
  ready: boolean;
  ingredients: Ingredient[];
  byId: Map<number, Ingredient>;
  byKey: Map<string, Ingredient>;
  popularity: Map<number, number>;
  aliasIndex: AliasIndex;
  stapleIds: number[];

  jainMode: boolean;
  vratMode: boolean;
  defaultDiet: DietFilter;
  assumedStaples: Set<number>;

  pantry: Set<number>;
  expiring: Set<number>;
  excluded: Set<number>;
  saved: Map<number, SavedRow>;

  /** Base ranking filters derived from the dietary shield + pantry. Screens extend with cuisine, search, etc. */
  baseFilters: RankFilters;
  /** Dietary shield: false for ingredients forbidden by Jain / Vrat mode. */
  isVisible: (ing: Ingredient) => boolean;
  /** Bumped whenever recipes / user data change so lists can re-query. */
  version: number;
  bump: () => void;

  togglePantry: (id: number) => void;
  addToPantry: (ids: number[]) => number;
  removeFromPantry: (ids: number[]) => void;
  toggleExpiring: (id: number) => void;
  clearPantry: () => void;
  applyPreset: (key: PresetKey) => void;
  toggleExcluded: (id: number) => void;

  setJainMode: (on: boolean) => void;
  setVratMode: (on: boolean) => void;
  setDefaultDiet: (d: DietFilter) => void;
  toggleStaple: (id: number) => void;

  isSaved: (recipeId: number) => boolean;
  toggleSaved: (recipeId: number) => void;
  reloadSaved: () => Promise<void>;

  toast: Toast | null;
  showToast: (message: string) => void;
  /** Extra bottom offset (dp) so toasts clear a screen's own floating bar (the Pantry's sticky summary). */
  toastLift: number;
  setToastLift: (dp: number) => void;

  recipeId: number | null;
  openRecipe: (id: number) => void;
  closeRecipe: () => void;
  cookingId: number | null;
  startCooking: (id: number) => void;
  stopCooking: () => void;
  deckOpen: boolean;
  setDeckOpen: (v: boolean) => void;
  voiceOpen: boolean;
  setVoiceOpen: (v: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}

const EMPTY_INDEX: AliasIndex = { phrases: new Map(), singles: [], skeletons: new Map(), maxWords: 1, all: [] };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [popularity, setPopularity] = useState<Map<number, number>>(new Map());
  const [aliasIndex, setAliasIndex] = useState<AliasIndex>(EMPTY_INDEX);
  const [stapleIds, setStapleIds] = useState<number[]>([]);

  const [jainMode, setJainState] = useState(false);
  const [vratMode, setVratState] = useState(false);
  const [defaultDiet, setDietState] = useState<DietFilter>('veg');
  const [assumedStaples, setAssumed] = useState<Set<number>>(new Set());
  const [pantry, setPantry] = useState<Set<number>>(new Set());
  const [expiring, setExpiringState] = useState<Set<number>>(new Set());
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState<Map<number, SavedRow>>(new Map());
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [toastLift, setToastLift] = useState(0);
  const [recipeId, setRecipeId] = useState<number | null>(null);
  const [cookingId, setCookingId] = useState<number | null>(null);
  const [deckOpen, setDeckOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const byId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const byKey = useMemo(() => new Map(ingredients.map((i) => [i.canonical_name, i])), [ingredients]);

  // ------------------------------------------------------------------ boot
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [ings, pop, aliases, staples, settings, pan, exc, sv] = await Promise.all([
        loadIngredients(db),
        loadPopularity(db),
        loadAliases(db),
        loadStapleIds(db),
        loadSettings(db),
        loadPantry(db),
        loadExcluded(db),
        loadSaved(db),
      ]);
      if (cancelled) return;
      setIngredients(ings);
      setPopularity(pop);
      setAliasIndex(buildAliasIndex(aliases));
      setStapleIds(staples);
      setJainState(settings.jain_mode === '1');
      setVratState(settings.vrat_mode === '1');
      setDietState((settings.default_diet as DietFilter) ?? 'veg');
      try {
        setAssumed(new Set(JSON.parse(settings.assumed_staples ?? '[]') as number[]));
      } catch {
        setAssumed(new Set(staples));
      }
      setPantry(new Set(pan.ids));
      setExpiringState(new Set(pan.expiring));
      setExcluded(new Set(exc));
      setSaved(new Map(sv.map((r) => [r.recipe_id, r])));
      setReady(true);
    })().catch((e) => console.warn('Skriti boot failed', e));
    return () => {
      cancelled = true;
    };
  }, [db]);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // ------------------------------------------------------------------ dietary shield
  const isVisible = useCallback(
    (ing: Ingredient) => (!jainMode || ing.is_jain_safe === 1) && (!vratMode || ing.is_vrat_safe === 1),
    [jainMode, vratMode],
  );

  /** Removes everything the active modes forbid from pantry / expiring / exclude lists. Returns purge count. */
  const purgeForbidden = useCallback(
    async (jain: boolean, vrat: boolean) => {
      const bad = (id: number) => {
        const ing = byId.get(id);
        return !!ing && ((jain && !ing.is_jain_safe) || (vrat && !ing.is_vrat_safe));
      };
      const purgePantry = [...pantry].filter(bad);
      const purgeExc = [...excluded].filter(bad);
      if (purgePantry.length) {
        await removePantry(db, purgePantry);
        setPantry((p) => new Set([...p].filter((x) => !purgePantry.includes(x))));
        setExpiringState((p) => new Set([...p].filter((x) => !purgePantry.includes(x))));
      }
      if (purgeExc.length) {
        await removeExcluded(db, purgeExc);
        setExcluded((p) => new Set([...p].filter((x) => !purgeExc.includes(x))));
      }
      return purgePantry.length;
    },
    [byId, db, excluded, pantry],
  );

  const setJainMode = useCallback(
    (on: boolean) => {
      setJainState(on);
      void setSetting(db, 'jain_mode', on ? '1' : '0');
      void purgeForbidden(on, vratMode).then((n) => {
        showToast(on ? `Jain Mode ON - roots & alliums hidden${n ? ` (${n} removed from pantry)` : ''}` : 'Jain Mode off');
      });
      bump();
    },
    [bump, db, purgeForbidden, showToast, vratMode],
  );

  const setVratMode = useCallback(
    (on: boolean) => {
      setVratState(on);
      void setSetting(db, 'vrat_mode', on ? '1' : '0');
      void purgeForbidden(jainMode, on).then((n) => {
        showToast(on ? `Navratri Vrat Mode ON - fasting-safe only${n ? ` (${n} removed from pantry)` : ''}` : 'Vrat Mode off');
      });
      bump();
    },
    [bump, db, jainMode, purgeForbidden, showToast],
  );

  const setDefaultDiet = useCallback(
    (d: DietFilter) => {
      setDietState(d);
      void setSetting(db, 'default_diet', d);
      bump();
    },
    [bump, db],
  );

  const toggleStaple = useCallback(
    (id: number) => {
      setAssumed((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        void setSetting(db, 'assumed_staples', JSON.stringify([...next]));
        return next;
      });
      bump();
    },
    [bump, db],
  );

  // ------------------------------------------------------------------ pantry
  const addToPantry = useCallback(
    (ids: number[]) => {
      const valid = ids.filter((id) => {
        const ing = byId.get(id);
        return ing && isVisible(ing);
      });
      const fresh = valid.filter((id) => !pantry.has(id));
      if (fresh.length) {
        setPantry((p) => new Set([...p, ...fresh]));
        void addPantry(db, fresh);
        // adding something you had marked "exclude" means you changed your mind
        const lifted = fresh.filter((id) => excluded.has(id));
        if (lifted.length) {
          setExcluded((p) => new Set([...p].filter((x) => !lifted.includes(x))));
          void removeExcluded(db, lifted);
        }
      }
      return valid.length;
    },
    [byId, db, excluded, isVisible, pantry],
  );

  const removeFromPantry = useCallback(
    (ids: number[]) => {
      setPantry((p) => new Set([...p].filter((x) => !ids.includes(x))));
      setExpiringState((p) => new Set([...p].filter((x) => !ids.includes(x))));
      void removePantry(db, ids);
    },
    [db],
  );

  const togglePantry = useCallback(
    (id: number) => {
      if (pantry.has(id)) removeFromPantry([id]);
      else addToPantry([id]);
    },
    [addToPantry, pantry, removeFromPantry],
  );

  const toggleExpiring = useCallback(
    (id: number) => {
      if (!pantry.has(id)) return;
      const on = !expiring.has(id);
      setExpiringState((p) => {
        const n = new Set(p);
        if (on) n.add(id);
        else n.delete(id);
        return n;
      });
      void dbSetExpiring(db, id, on);
      haptic.tap();
      showToast(on ? `${byId.get(id)?.display_name} marked "use soon" - recipes using it rank higher` : 'Expiring flag cleared');
    },
    [byId, db, expiring, pantry, showToast],
  );

  const clearPantry = useCallback(() => {
    void replacePantry(db, []);
    setPantry(new Set());
    setExpiringState(new Set());
  }, [db]);

  const applyPreset = useCallback(
    (key: PresetKey) => {
      const preset = PRESETS[key];
      const jain = key === 'pure_jain' ? true : jainMode;
      const vrat = key === 'vrat' ? true : vratMode;
      if (key === 'pure_jain' && !jainMode) {
        setJainState(true);
        void setSetting(db, 'jain_mode', '1');
      }
      if (key === 'vrat' && !vratMode) {
        setVratState(true);
        void setSetting(db, 'vrat_mode', '1');
      }
      const ids = preset.items
        .map((k) => byKey.get(k))
        .filter((i): i is Ingredient => !!i && (!jain || !!i.is_jain_safe) && (!vrat || !!i.is_vrat_safe))
        .map((i) => i.id);
      void replacePantry(db, ids, ids[0]);
      setPantry(new Set(ids));
      setExpiringState(new Set(ids.length ? [ids[0]] : []));
      setExcluded((prev) => {
        const keep = new Set([...prev].filter((x) => !ids.includes(x)));
        void removeExcluded(db, [...prev].filter((x) => ids.includes(x)));
        return keep;
      });
      haptic.medium();
      showToast(`Loaded ${ids.length} pantry ingredients`);
      bump();
    },
    [bump, byKey, db, jainMode, showToast, vratMode],
  );

  const toggleExcluded = useCallback(
    (id: number) => {
      if (excluded.has(id)) {
        setExcluded((p) => new Set([...p].filter((x) => x !== id)));
        void removeExcluded(db, [id]);
      } else {
        setExcluded((p) => new Set([...p, id]));
        void addExcluded(db, id);
        if (pantry.has(id)) removeFromPantry([id]);
      }
    },
    [db, excluded, pantry, removeFromPantry],
  );

  // ------------------------------------------------------------------ saved
  const reloadSaved = useCallback(async () => {
    const rows = await loadSaved(db);
    setSaved(new Map(rows.map((r) => [r.recipe_id, r])));
  }, [db]);

  const isSaved = useCallback((id: number) => saved.has(id), [saved]);

  const toggleSaved = useCallback(
    (id: number) => {
      if (saved.has(id)) {
        setSaved((p) => {
          const n = new Map(p);
          n.delete(id);
          return n;
        });
        void unsaveRecipe(db, id);
        showToast('Removed from your cookbook');
      } else {
        const row: SavedRow = { recipe_id: id, folder_name: 'All Saved', personal_note: null, saved_at: Date.now() };
        setSaved((p) => new Map(p).set(id, row));
        void saveRecipe(db, id);
        haptic.success();
        showToast('Saved to your cookbook');
      }
    },
    [db, saved, showToast],
  );

  // ------------------------------------------------------------------ derived filters
  const baseFilters = useMemo<RankFilters>(
    () => ({
      pantryIds: [...pantry],
      assumedIds: [...assumedStaples],
      expiringIds: [...expiring],
      excludedIds: [...excluded],
      jain: jainMode,
      vrat: vratMode,
      diet: defaultDiet,
      cuisine: null,
      appliance: null,
      maxMinutes: null,
      course: null,
      expiringOnly: false,
      missing: 'all',
      search: '',
      limit: 60,
      offset: 0,
    }),
    [assumedStaples, defaultDiet, excluded, expiring, jainMode, pantry, vratMode],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ready, ingredients, byId, byKey, popularity, aliasIndex, stapleIds,
      jainMode, vratMode, defaultDiet, assumedStaples, pantry, expiring, excluded, saved,
      baseFilters, isVisible, version, bump,
      togglePantry, addToPantry, removeFromPantry, toggleExpiring, clearPantry, applyPreset, toggleExcluded,
      setJainMode, setVratMode, setDefaultDiet, toggleStaple,
      isSaved, toggleSaved, reloadSaved,
      toast, showToast, toastLift, setToastLift,
      recipeId, openRecipe: setRecipeId, closeRecipe: () => setRecipeId(null),
      cookingId, startCooking: setCookingId, stopCooking: () => setCookingId(null),
      deckOpen, setDeckOpen, voiceOpen, setVoiceOpen,
    }),
    [
      ready, ingredients, byId, byKey, popularity, aliasIndex, stapleIds,
      jainMode, vratMode, defaultDiet, assumedStaples, pantry, expiring, excluded, saved,
      baseFilters, isVisible, version, bump,
      togglePantry, addToPantry, removeFromPantry, toggleExpiring, clearPantry, applyPreset, toggleExcluded,
      setJainMode, setVratMode, setDefaultDiet, toggleStaple,
      isSaved, toggleSaved, reloadSaved,
      toast, showToast, toastLift, recipeId, cookingId, deckOpen, voiceOpen,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
