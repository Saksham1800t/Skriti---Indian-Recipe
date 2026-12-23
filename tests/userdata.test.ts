/**
 * Write paths, run against a throw-away COPY of assets/db/recipes.db: the course-label migration and
 * the family recipe create / edit / delete cycle.
 */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { applyDataFixes, ensureGrocerySchema } from '../src/db/migrations.ts';
import { combineQuantities } from '../src/utils/format.ts';
import { buildAliasIndex, exactIngredient } from '../src/utils/matchText.ts';
import { COURSE_FIXES } from '../src/db/courseFixes.generated.ts';
import { addGrocery, clearCheckedGrocery, createCustomRecipe, deleteCustomRecipe, loadGrocery, removeGrocery, saveRecipe, setPlanSlot, toggleGrocery, updateCustomRecipe } from '../src/db/userStore.ts';
import { getRecipeDetail, loadAliases, loadIngredients, loadStapleIds, rankRecipes } from '../src/db/queries.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(path.join(tmpdir(), 'skriti-test-'));
const file = path.join(dir, 'recipes.db');
copyFileSync(path.resolve(here, '../assets/db/recipes.db'), file);
const raw = new DatabaseSync(file);
after(() => {
  raw.close();
  rmSync(dir, { recursive: true, force: true });
});

// the user tables the app creates on first launch
raw.exec(`
CREATE TABLE saved_recipes (recipe_id INTEGER PRIMARY KEY, folder_name TEXT, personal_note TEXT, saved_at INTEGER NOT NULL);
CREATE TABLE meal_plan (day_slot TEXT PRIMARY KEY, recipe_id INTEGER NOT NULL);
`);

const args = (p: unknown) => (Array.isArray(p) ? (p as never[]) : [p as never]);
const db = {
  async getAllAsync(sql: string, p: unknown = []) {
    return raw.prepare(sql).all(...args(p)) as never[];
  },
  async getFirstAsync(sql: string, p: unknown = []) {
    return raw.prepare(sql).get(...args(p)) as never;
  },
  async runAsync(sql: string, p: unknown = []) {
    const r = raw.prepare(sql).run(...args(p));
    return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
  },
  async execAsync(sql: string) {
    raw.exec(sql);
  },
  async withTransactionAsync(fn: () => Promise<void>) {
    raw.exec('BEGIN');
    try {
      await fn();
      raw.exec('COMMIT');
    } catch (e) {
      raw.exec('ROLLBACK');
      throw e;
    }
  },
} as never;

const one = <T>(sql: string) => raw.prepare(sql).get() as T;
const courseOf = (title: string) => (raw.prepare('SELECT course FROM recipes WHERE title = ? COLLATE NOCASE').get(title) as { course: string } | undefined)?.course;

test('course migration corrects the known mistakes, once', async () => {
  const before = one<{ n: number }>('SELECT COUNT(*) n FROM recipes').n;
  await applyDataFixes(db, COURSE_FIXES);
  assert.equal(one<{ user_version: number }>('PRAGMA user_version').user_version, 2);
  assert.equal(one<{ n: number }>('SELECT COUNT(*) n FROM recipes').n, before);
  assert.equal(courseOf('Healthy Spinach Idli (steamed Spinach Savory Cake)'), 'Breakfast');
  assert.equal(courseOf('Jain White Sauce Pasta'), 'Main Course');
  assert.equal(courseOf('Orange Marmalade Tea Cake'), 'Dessert');
  assert.equal(courseOf('Cabbage & Buttermilk Curry'), 'Main Course');
  assert.equal(courseOf('Chaat Masala'), 'Side');
  const meatDessert = one<{ n: number }>("SELECT COUNT(*) n FROM recipes WHERE course = 'Dessert' AND (title LIKE '%chicken%' OR title LIKE '% curry' OR title LIKE '%idli%')").n;
  assert.equal(meatDessert, 0);
  // second run is a no-op, even if a row was changed since
  raw.exec("UPDATE recipes SET course = 'Snack' WHERE id = 1");
  await applyDataFixes(db, COURSE_FIXES);
  assert.equal(one<{ course: string }>('SELECT course FROM recipes WHERE id = 1').course, 'Snack');
});

test('family recipe: create, edit in place, delete; bundled recipes are protected', async () => {
  const ingredients = await loadIngredients(db);
  const staples = await loadStapleIds(db);
  const id = (k: string) => ingredients.find((i) => i.canonical_name === k)!.id;

  const rid = await createCustomRecipe(db, { title: 'Test Kadhi', cuisine: 'Gujarati', minutes: 30, servings: 4, steps: ['Whisk.', 'Simmer.'], ingredientIds: [id('curd'), id('besan')] }, ingredients, staples);
  await saveRecipe(db, rid);
  await setPlanSlot(db, 'Mon-Lunch', rid);
  let d = await getRecipeDetail(db, rid);
  assert.equal(d!.ingredients.length, 2);
  assert.equal(d!.is_jain, 1);
  assert.ok(d!.ingredients.every((i) => i.quantity_num == null), 'no quantities, so the scaler is hidden');

  await updateCustomRecipe(db, rid, { title: 'Test Onion Kadhi', cuisine: 'Rajasthani', minutes: 45, servings: 4, steps: ['Fry.', 'Whisk.', 'Simmer.'], ingredientIds: [id('curd'), id('besan'), id('onion'), id('salt')] }, ingredients, staples);
  d = await getRecipeDetail(db, rid);
  assert.equal(d!.title, 'Test Onion Kadhi');
  assert.equal(d!.ingredients.length, 4);
  assert.equal(d!.steps.length, 3);
  assert.equal(d!.is_jain, 0, 'adding onion removes the Jain flag');
  const ranked = await rankRecipes(db, { pantryIds: [id('curd'), id('besan'), id('onion')], assumedIds: [id('salt')], expiringIds: [], excludedIds: [], jain: false, vrat: false, diet: 'veg', cuisine: 'Rajasthani', appliance: null, maxMinutes: null, course: null, expiringOnly: false, missing: '0', search: 'Test Onion', limit: 5, offset: 0 }, staples);
  assert.equal(ranked[0]?.id, rid, 'matching engine uses the edited ingredient list');

  // edits and deletes never touch a bundled recipe
  const bundled = one<{ title: string }>('SELECT title FROM recipes WHERE id = 1').title;
  await updateCustomRecipe(db, 1, { title: 'HACKED', cuisine: 'Thai', minutes: 5, servings: 1, steps: ['x'], ingredientIds: [id('curd')] }, ingredients, staples);
  await deleteCustomRecipe(db, 1);
  assert.equal(one<{ title: string }>('SELECT title FROM recipes WHERE id = 1').title, bundled);
  assert.ok(one<{ n: number }>('SELECT COUNT(*) n FROM recipe_ingredients WHERE recipe_id = 1').n > 1);

  await deleteCustomRecipe(db, rid);
  for (const t of ['recipes WHERE id', 'recipe_ingredients WHERE recipe_id', 'saved_recipes WHERE recipe_id', 'meal_plan WHERE recipe_id']) {
    assert.equal(one<{ n: number }>(`SELECT COUNT(*) n FROM ${t} = ${rid}`).n, 0, t);
  }
});

test('quantities add up across recipes', () => {
  const q = (quantity_num: number | null, unit: string | null) => ({ quantity_num, unit });
  assert.equal(combineQuantities([q(0.5, 'cup'), q(4, 'tbsp')]), '3/4 cup');
  assert.equal(combineQuantities([q(1, 'tsp'), q(2, 'tsp')]), '3 tsp', 'one unit stays as written');
  assert.equal(combineQuantities([q(600, 'g'), q(0.5, 'kg')]), '1.1 kg');
  assert.equal(combineQuantities([q(2, null), q(3, null)]), '5');
  assert.equal(combineQuantities([q(1, 'cup'), q(200, 'g')]), '1 cup + 200 g', 'cannot convert volume to weight');
  assert.equal(combineQuantities([q(2, 'bunch'), q(null, null)]), '2 bunches + more');
  assert.equal(combineQuantities([q(null, null)]), '');
  assert.equal(combineQuantities([]), '');
});

test('grocery: an older list is upgraded, recipes combine, and removal cleans up', async () => {
  const ingredients = await loadIngredients(db);
  const tomato = ingredients.find((i) => i.canonical_name === 'tomato')!;
  // the table as the previous version of the app created it
  raw.exec("CREATE TABLE grocery_items (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, aisle TEXT NOT NULL, checked INTEGER NOT NULL DEFAULT 0)");
  raw.prepare('INSERT INTO grocery_items(label, aisle) VALUES (?, ?)').run(tomato.display_name, 'Produce');
  await ensureGrocerySchema(db);
  await ensureGrocerySchema(db); // every launch
  let list = await loadGrocery(db);
  assert.equal(list[0].ingredient_id, tomato.id, 'existing line matched to its ingredient');

  const need = (recipe_id: number, quantity_num: number) => ({
    label: tomato.display_name, aisle: 'Produce', ingredientId: tomato.id,
    source: { recipe_id, recipe_title: `Recipe ${recipe_id}`, quantity_num, unit: null },
  });
  await addGrocery(db, [need(1, 2)]);
  await addGrocery(db, [need(2, 3)]);
  await addGrocery(db, [need(1, 4)]); // same recipe again at 2x: replaces, not adds
  list = await loadGrocery(db);
  assert.equal(list.length, 1, 'one line for tomato');
  assert.equal(list[0].sources.length, 2);
  assert.equal(combineQuantities(list[0].sources), '7');

  // something already bought is not merged into; a new line starts
  await toggleGrocery(db, list[0].id, true);
  assert.deepEqual(await addGrocery(db, [need(3, 1)]), { added: 1, updated: 0 });
  assert.equal((await loadGrocery(db)).length, 2);

  await clearCheckedGrocery(db);
  list = await loadGrocery(db);
  assert.equal(list.length, 1);
  await removeGrocery(db, list[0].id);
  assert.equal(one<{ n: number }>('SELECT COUNT(*) n FROM grocery_sources').n, 0, 'no orphaned sources');
});

test('typed grocery items are recognised only when they name an ingredient', async () => {
  const index = buildAliasIndex(await loadAliases(db));
  const ingredients = await loadIngredients(db);
  const name = (t: string) => ingredients.find((i) => i.id === exactIngredient(t, index))?.canonical_name;
  assert.equal(name('hara dhaniya') ?? name('hara dhania'), 'coriander');
  assert.equal(name('aloo'), 'potato');
  assert.equal(name('Tomatoes'), 'tomato');
  assert.equal(name('dish soap'), undefined);
  assert.equal(name('paneer for the party'), undefined);
});
