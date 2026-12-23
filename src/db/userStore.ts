/** Local persistence for pantry, expiring flags, excludes, settings, saved, grocery, planner and journal. */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { GroceryRow, GrocerySource, Ingredient, JournalRow, SavedRow } from './types';

const now = () => Date.now();

/**
 * All transactional writes run through one queue. The UI fires several writes at once (e.g. loading a
 * pantry preset), and expo-sqlite transactions on a single connection must never overlap
 * ("cannot start a transaction within a transaction").
 */
let writeChain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeChain.then(fn, fn);
  writeChain = run.catch(() => undefined);
  return run;
}

// ---------------------------------------------------------------- settings
export async function loadSettings(db: SQLiteDatabase): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM user_settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync('INSERT INTO user_settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

// ---------------------------------------------------------------- pantry
export async function loadPantry(db: SQLiteDatabase): Promise<{ ids: number[]; expiring: number[] }> {
  const rows = await db.getAllAsync<{ ingredient_id: number; is_expiring: number }>('SELECT ingredient_id, is_expiring FROM user_pantry ORDER BY added_at');
  return { ids: rows.map((r) => r.ingredient_id), expiring: rows.filter((r) => r.is_expiring).map((r) => r.ingredient_id) };
}

export async function addPantry(db: SQLiteDatabase, ids: number[]): Promise<void> {
  await serial(() =>
    db.withTransactionAsync(async () => {
    for (const id of ids) {
      await db.runAsync('INSERT OR IGNORE INTO user_pantry(ingredient_id, is_expiring, added_at) VALUES (?, 0, ?)', [id, now()]);
    }
    }),
  );
}

export async function removePantry(db: SQLiteDatabase, ids: number[]): Promise<void> {
  await serial(() =>
    db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync('DELETE FROM user_pantry WHERE ingredient_id = ?', [id]);
    }),
  );
}

export async function replacePantry(db: SQLiteDatabase, ids: number[], expiringId?: number): Promise<void> {
  await serial(() =>
    db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM user_pantry');
    for (const id of ids) {
      await db.runAsync('INSERT INTO user_pantry(ingredient_id, is_expiring, added_at) VALUES (?, ?, ?)', [id, id === expiringId ? 1 : 0, now()]);
    }
    }),
  );
}

export async function setExpiring(db: SQLiteDatabase, id: number, expiring: boolean): Promise<void> {
  await db.runAsync('UPDATE user_pantry SET is_expiring = ? WHERE ingredient_id = ?', [expiring ? 1 : 0, id]);
}

// ---------------------------------------------------------------- excludes
export async function loadExcluded(db: SQLiteDatabase): Promise<number[]> {
  const rows = await db.getAllAsync<{ ingredient_id: number }>('SELECT ingredient_id FROM user_excluded_ingredients');
  return rows.map((r) => r.ingredient_id);
}

export async function addExcluded(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('INSERT OR IGNORE INTO user_excluded_ingredients(ingredient_id) VALUES (?)', [id]);
}

export async function removeExcluded(db: SQLiteDatabase, ids: number[]): Promise<void> {
  await serial(() =>
    db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync('DELETE FROM user_excluded_ingredients WHERE ingredient_id = ?', [id]);
    }),
  );
}

// ---------------------------------------------------------------- saved
export async function loadSaved(db: SQLiteDatabase): Promise<SavedRow[]> {
  return db.getAllAsync<SavedRow>('SELECT * FROM saved_recipes ORDER BY saved_at DESC');
}

export async function saveRecipe(db: SQLiteDatabase, id: number, folder = 'All Saved'): Promise<void> {
  await db.runAsync('INSERT OR IGNORE INTO saved_recipes(recipe_id, folder_name, saved_at) VALUES (?, ?, ?)', [id, folder, now()]);
}

export async function unsaveRecipe(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM saved_recipes WHERE recipe_id = ?', [id]);
}

export async function setSavedNote(db: SQLiteDatabase, id: number, note: string): Promise<void> {
  await db.runAsync('UPDATE saved_recipes SET personal_note = ? WHERE recipe_id = ?', [note, id]);
}

export async function setSavedFolder(db: SQLiteDatabase, id: number, folder: string): Promise<void> {
  await db.runAsync('UPDATE saved_recipes SET folder_name = ? WHERE recipe_id = ?', [folder, id]);
}

// ---------------------------------------------------------------- grocery
export const AISLES = ['Produce', 'Dairy & Paneer', 'Meat & Eggs', 'Spices & Pantry'] as const;
export type Aisle = (typeof AISLES)[number];

const PRODUCE_FRUITS = new Set(['banana', 'mango', 'apple', 'orange', 'pineapple', 'berries', 'pomegranate', 'papaya', 'grapes', 'avocado', 'coconut']);

export function aisleFor(ing: Pick<Ingredient, 'category' | 'canonical_name'>): Aisle {
  switch (ing.category) {
    case 'Vegetables':
    case 'Aromatics & Roots':
      return 'Produce';
    case 'Dairy & Paneer':
      return 'Dairy & Paneer';
    case 'Meat, Fish & Eggs':
      return 'Meat & Eggs';
    case 'Fruits & Nuts':
      return PRODUCE_FRUITS.has(ing.canonical_name) ? 'Produce' : 'Spices & Pantry';
    default:
      return 'Spices & Pantry';
  }
}

export async function loadGrocery(db: SQLiteDatabase): Promise<GroceryRow[]> {
  const items = await db.getAllAsync<Omit<GroceryRow, 'sources'>>('SELECT * FROM grocery_items ORDER BY checked ASC, id ASC');
  const sources = await db.getAllAsync<GrocerySource & { item_id: number }>('SELECT * FROM grocery_sources ORDER BY rowid');
  const byItem = new Map<number, GrocerySource[]>();
  for (const { item_id, ...source } of sources) {
    const list = byItem.get(item_id) ?? [];
    list.push(source);
    byItem.set(item_id, list);
  }
  return items.map((it) => ({ ...it, sources: byItem.get(it.id) ?? [] }));
}

export interface GroceryInput {
  label: string;
  aisle: string;
  ingredientId?: number | null;
  source?: GrocerySource;
}

/**
 * Adds to the list, combining with an unbought line for the same ingredient (or the same label). A recipe
 * counts once per line: adding it again replaces its quantity instead of doubling it.
 */
export async function addGrocery(db: SQLiteDatabase, items: GroceryInput[]): Promise<{ added: number; updated: number }> {
  let added = 0;
  let updated = 0;
  await serial(() =>
    db.withTransactionAsync(async () => {
      for (const it of items) {
        const found = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM grocery_items WHERE checked = 0 AND (ingredient_id = ? OR lower(label) = lower(?)) ORDER BY id LIMIT 1',
          [it.ingredientId ?? null, it.label],
        );
        let itemId = found?.id;
        if (itemId == null) {
          const res = await db.runAsync('INSERT INTO grocery_items(label, aisle, checked, ingredient_id) VALUES (?, ?, 0, ?)', [it.label, it.aisle, it.ingredientId ?? null]);
          itemId = res.lastInsertRowId;
          added++;
        } else if (it.source) {
          updated++;
        }
        if (it.source) {
          await db.runAsync(
            `INSERT INTO grocery_sources(item_id, recipe_id, recipe_title, quantity_num, unit) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(item_id, recipe_id) DO UPDATE SET recipe_title = excluded.recipe_title, quantity_num = excluded.quantity_num, unit = excluded.unit`,
            [itemId, it.source.recipe_id, it.source.recipe_title, it.source.quantity_num, it.source.unit],
          );
        }
      }
    }),
  );
  return { added, updated };
}

export async function toggleGrocery(db: SQLiteDatabase, id: number, checked: boolean): Promise<void> {
  await db.runAsync('UPDATE grocery_items SET checked = ? WHERE id = ?', [checked ? 1 : 0, id]);
}

export async function removeGroceryItems(db: SQLiteDatabase, ids: number[]): Promise<void> {
  await serial(() =>
    db.withTransactionAsync(async () => {
      for (const id of ids) {
        await db.runAsync('DELETE FROM grocery_sources WHERE item_id = ?', [id]);
        await db.runAsync('DELETE FROM grocery_items WHERE id = ?', [id]);
      }
    }),
  );
}

export async function clearCheckedGrocery(db: SQLiteDatabase): Promise<void> {
  const rows = await db.getAllAsync<{ id: number }>('SELECT id FROM grocery_items WHERE checked = 1');
  await removeGroceryItems(db, rows.map((r) => r.id));
}

export async function removeGrocery(db: SQLiteDatabase, id: number): Promise<void> {
  await removeGroceryItems(db, [id]);
}

// ---------------------------------------------------------------- meal plan
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const MEALS = ['Lunch', 'Dinner'] as const;
export type Day = (typeof DAYS)[number];
export type Meal = (typeof MEALS)[number];
export const slotKey = (day: Day, meal: Meal) => `${day}-${meal}`;

export async function loadPlan(db: SQLiteDatabase): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ day_slot: string; recipe_id: number }>('SELECT day_slot, recipe_id FROM meal_plan');
  return Object.fromEntries(rows.map((r) => [r.day_slot, r.recipe_id]));
}

export async function setPlanSlot(db: SQLiteDatabase, slot: string, recipeId: number | null): Promise<void> {
  if (recipeId == null) await db.runAsync('DELETE FROM meal_plan WHERE day_slot = ?', [slot]);
  else await db.runAsync('INSERT INTO meal_plan(day_slot, recipe_id) VALUES (?, ?) ON CONFLICT(day_slot) DO UPDATE SET recipe_id = excluded.recipe_id', [slot, recipeId]);
}

// ---------------------------------------------------------------- cooked journal
export async function loadJournal(db: SQLiteDatabase): Promise<JournalRow[]> {
  return db.getAllAsync<JournalRow>('SELECT * FROM cooked_journal ORDER BY cooked_at DESC');
}

export async function addJournalEntry(
  db: SQLiteDatabase,
  e: Omit<JournalRow, 'id' | 'cooked_at'>,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO cooked_journal(recipe_id, recipe_title, cuisine, photo_uri, rating, rescued_count, saved_inr, cooked_at) VALUES (?,?,?,?,?,?,?,?)',
    [e.recipe_id, e.recipe_title, e.cuisine, e.photo_uri, e.rating, e.rescued_count, e.saved_inr, now()],
  );
}

export async function journalTotals(db: SQLiteDatabase): Promise<{ cooked: number; rescued: number; saved: number }> {
  const r = await db.getFirstAsync<{ cooked: number; rescued: number | null; saved: number | null }>(
    'SELECT COUNT(*) AS cooked, SUM(rescued_count) AS rescued, SUM(saved_inr) AS saved FROM cooked_journal',
  );
  return { cooked: r?.cooked ?? 0, rescued: r?.rescued ?? 0, saved: r?.saved ?? 0 };
}

// ---------------------------------------------------------------- custom (family) recipes
export interface CustomRecipeInput {
  title: string;
  cuisine: string;
  minutes: number;
  servings: number;
  steps: string[];
  ingredientIds: number[];
}

/** Diet flags and staple bitmask of a family recipe, derived from its ingredients. */
function describeCustom(input: CustomRecipeInput, ingredients: Ingredient[], stapleIds: number[]) {
  const picked = ingredients.filter((i) => input.ingredientIds.includes(i.id));
  const nonveg = picked.some((i) => i.category === 'Meat, Fish & Eggs' && i.canonical_name !== 'egg');
  const egg = picked.some((i) => i.canonical_name === 'egg');
  let mask = 0;
  stapleIds.forEach((id, bit) => {
    if (input.ingredientIds.includes(id)) mask |= 1 << bit;
  });
  return {
    picked,
    mask,
    jain: picked.every((i) => i.is_jain_safe) ? 1 : 0,
    vrat: picked.length > 0 && picked.every((i) => i.is_vrat_safe) ? 1 : 0,
    diet: nonveg ? 'non-veg' : egg ? 'egg' : 'veg',
    steps: JSON.stringify(input.steps.map((text, i) => ({ step: i + 1, text, timer_secs: null }))),
  };
}

async function insertCustomIngredients(db: SQLiteDatabase, recipeId: number, picked: Ingredient[]): Promise<void> {
  for (const ing of picked) {
    await db.runAsync('INSERT INTO recipe_ingredients(recipe_id, ingredient_id, quantity_num, unit, raw_label) VALUES (?, ?, NULL, NULL, ?)', [recipeId, ing.id, ing.display_name]);
  }
}

/** Stores a family recipe as a first-class recipe so the same matching engine ranks it. */
export async function createCustomRecipe(db: SQLiteDatabase, input: CustomRecipeInput, ingredients: Ingredient[], stapleIds: number[]): Promise<number> {
  const d = describeCustom(input, ingredients, stapleIds);
  let newId = 0;
  await serial(() =>
    db.withTransactionAsync(async () => {
      const res = await db.runAsync(
        `INSERT INTO recipes(title, cuisine, course, diet_type, is_jain, is_vrat, prep_cook_mins, servings, appliance_tags, instructions_json, source, ingredient_count, staple_mask)
         VALUES (?, ?, 'Main Course', ?, ?, ?, ?, ?, '[]', ?, 'family', ?, ?)`,
        [input.title, input.cuisine, d.diet, d.jain, d.vrat, input.minutes, input.servings, d.steps, d.picked.length, d.mask],
      );
      newId = res.lastInsertRowId;
      await insertCustomIngredients(db, newId, d.picked);
    }),
  );
  return newId;
}

/** Rewrites a family recipe in place (same id, so it stays saved, planned and noted). Bundled recipes are never touched. */
export async function updateCustomRecipe(db: SQLiteDatabase, id: number, input: CustomRecipeInput, ingredients: Ingredient[], stapleIds: number[]): Promise<void> {
  const d = describeCustom(input, ingredients, stapleIds);
  await serial(() =>
    db.withTransactionAsync(async () => {
      const res = await db.runAsync(
        `UPDATE recipes SET title = ?, cuisine = ?, diet_type = ?, is_jain = ?, is_vrat = ?, prep_cook_mins = ?, servings = ?, instructions_json = ?, ingredient_count = ?, staple_mask = ?
         WHERE id = ? AND source = 'family'`,
        [input.title, input.cuisine, d.diet, d.jain, d.vrat, input.minutes, input.servings, d.steps, d.picked.length, d.mask, id],
      );
      if (!res.changes) return;
      await db.runAsync('DELETE FROM recipe_ingredients WHERE recipe_id = ?', [id]);
      await insertCustomIngredients(db, id, d.picked);
    }),
  );
}

/** Removes a family recipe and everything that points at it. The cooked journal keeps its history. */
export async function deleteCustomRecipe(db: SQLiteDatabase, id: number): Promise<void> {
  await serial(() =>
    db.withTransactionAsync(async () => {
      const own = await db.getFirstAsync<{ id: number }>("SELECT id FROM recipes WHERE id = ? AND source = 'family'", [id]);
      if (!own) return;
      // linked rows first, then the recipe itself
      await db.runAsync('DELETE FROM recipe_ingredients WHERE recipe_id = ?', [id]);
      await db.runAsync('DELETE FROM saved_recipes WHERE recipe_id = ?', [id]);
      await db.runAsync('DELETE FROM meal_plan WHERE recipe_id = ?', [id]);
      await db.runAsync('DELETE FROM recipes WHERE id = ?', [id]);
    }),
  );
}
