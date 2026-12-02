/**
 * Engine tests - run the REAL query code in src/db/queries.ts against the REAL assets/db/recipes.db.
 * A thin adapter maps the expo-sqlite async API onto Node's built-in SQLite so no device is needed.
 *
 *   npm test        (node --experimental-strip-types --test tests/*.test.ts)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { bestUnlockIngredient, countReady, getRankedByIds, getRecipeDetail, loadAliases, loadIngredients, loadStapleIds, rankRecipes } from '../src/db/queries.ts';
import { buildAliasIndex, matchIngredients, suggestIngredients } from '../src/utils/matchText.ts';
import { formatNumber, scaleLabel } from '../src/utils/format.ts';
import type { RankFilters } from '../src/db/types.ts';

const dbPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/db/recipes.db');
const raw = new DatabaseSync(dbPath, { readOnly: true });

/** Minimal stand-in for expo-sqlite's SQLiteDatabase (the subset queries.ts uses). */
const db = {
  async getAllAsync(sql: string, params: unknown = []) {
    const st = raw.prepare(sql);
    return (Array.isArray(params) ? st.all(...(params as never[])) : st.all(params as never)) as never[];
  },
  async getFirstAsync(sql: string, params: unknown = []) {
    const st = raw.prepare(sql);
    return (Array.isArray(params) ? st.get(...(params as never[])) : st.get(params as never)) as never;
  },
} as never;

const q = <T = Record<string, number>>(sql: string): T[] => raw.prepare(sql).all() as T[];

const ingredients = await loadIngredients(db);
const id = (key: string) => {
  const i = ingredients.find((x) => x.canonical_name === key);
  assert.ok(i, `ingredient ${key} exists`);
  return i.id;
};
const stapleIds = await loadStapleIds(db);
const assumed = ['salt', 'water', 'oil', 'turmeric', 'cumin', 'red_chili'].map(id);

const base = (over: Partial<RankFilters> = {}): RankFilters => ({
  pantryIds: ['paneer', 'tomato', 'capsicum', 'butter', 'cashews'].map(id),
  assumedIds: assumed,
  expiringIds: [],
  excludedIds: [],
  jain: false,
  vrat: false,
  diet: 'veg',
  cuisine: null,
  appliance: null,
  maxMinutes: null,
  course: null,
  expiringOnly: false,
  missing: 'all',
  search: '',
  limit: 60,
  offset: 0,
  ...over,
});

// --------------------------------------------------------------- database build checks (plan Phase 2)
test('database meets the plan targets', () => {
  const total = q<{ n: number }>('SELECT COUNT(*) n FROM recipes')[0].n;
  const jain = q<{ n: number }>('SELECT COUNT(*) n FROM recipes WHERE is_jain = 1')[0].n;
  const vrat = q<{ n: number }>('SELECT COUNT(*) n FROM recipes WHERE is_vrat = 1')[0].n;
  console.log(`  recipes=${total} jain=${jain} vrat=${vrat}`);
  assert.ok(total > 7500, `total ${total} > 7500`);
  assert.ok(jain > 1200, `jain ${jain} > 1200`);
  assert.ok(vrat > 150, `vrat ${vrat} > 150`);
});

test('no beef, pork or alcohol anywhere', () => {
  const bad = q<{ n: number }>(
    "SELECT COUNT(*) n FROM recipe_ingredients WHERE (raw_label LIKE '%beef%' AND raw_label NOT LIKE '%beefsteak%') OR raw_label LIKE '%pork%' OR raw_label LIKE '% bacon%' OR raw_label LIKE '% vodka%' OR raw_label LIKE '% rum %'",
  )[0].n;
  assert.equal(bad, 0);
});

test('every Jain recipe is free of jain-unsafe ingredients (and the rule is not vacuous)', () => {
  const violations = q<{ n: number }>(
    `SELECT COUNT(*) n FROM recipes r WHERE r.is_jain = 1 AND EXISTS (
       SELECT 1 FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
       WHERE ri.recipe_id = r.id AND i.is_jain_safe = 0)`,
  )[0].n;
  assert.equal(violations, 0);
  const rawLeaks = q<{ n: number }>(
    `SELECT COUNT(*) n FROM recipes r JOIN recipe_ingredients ri ON ri.recipe_id = r.id
     WHERE r.is_jain = 1 AND (lower(ri.raw_label) LIKE '%onion%' OR lower(ri.raw_label) LIKE '%garlic%' OR lower(ri.raw_label) LIKE '%potato%' OR lower(ri.raw_label) LIKE '%ginger%')`,
  )[0].n;
  assert.equal(rawLeaks, 0, 'no onion/garlic/potato/ginger text in any Jain recipe ingredient line');
  const unsafeCount = q<{ n: number }>('SELECT COUNT(*) n FROM ingredients WHERE is_jain_safe = 0')[0].n;
  assert.ok(unsafeCount >= 15, 'blocklist actually flags ingredients');
});

test('every Vrat recipe uses only allowlisted ingredients', () => {
  const v = q<{ n: number }>(
    `SELECT COUNT(*) n FROM recipes r WHERE r.is_vrat = 1 AND EXISTS (
       SELECT 1 FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
       WHERE ri.recipe_id = r.id AND i.is_vrat_safe = 0 AND i.canonical_name <> 'water')`,
  )[0].n;
  assert.equal(v, 0);
});

// --------------------------------------------------------------- ranking engine (plan Phase 3)
test('ranking: counts are consistent and ordered by missing ascending', async () => {
  const rows = await rankRecipes(db, base(), stapleIds);
  assert.ok(rows.length > 0);
  for (const r of rows) {
    assert.equal(r.missing_count, r.required_count - r.matched_count);
    assert.ok(r.matched_count >= 0 && r.missing_count >= 0);
  }
  const miss = rows.map((r) => r.missing_count);
  assert.deepEqual(miss, [...miss].sort((a, b) => a - b), 'sorted by missing_count asc when no expiring items');
});

test('ranking: matched/missing numbers agree with a brute-force recount', async () => {
  const f = base();
  const rows = await rankRecipes(db, f, stapleIds);
  for (const r of rows.slice(0, 25)) {
    const ing = q<{ ingredient_id: number }>(`SELECT ingredient_id FROM recipe_ingredients WHERE recipe_id = ${r.id}`).map((x) => x.ingredient_id);
    const required = ing.filter((i) => !f.assumedIds.includes(i));
    const matched = required.filter((i) => f.pantryIds.includes(i));
    assert.equal(r.required_count, required.length, `required for #${r.id}`);
    assert.equal(r.matched_count, matched.length, `matched for #${r.id}`);
  }
});

test('Jain mode: results are strictly is_jain = 1', async () => {
  const rows = await rankRecipes(db, base({ jain: true, limit: 200 }), stapleIds);
  assert.ok(rows.length > 50);
  assert.ok(rows.every((r) => r.is_jain === 1));
});

test('Vrat mode: results are strictly is_vrat = 1', async () => {
  const rows = await rankRecipes(db, base({ vrat: true, pantryIds: ['sabudana', 'potato', 'peanuts', 'green_chili', 'lemon'].map(id), limit: 100 }), stapleIds);
  assert.ok(rows.length > 0);
  assert.ok(rows.every((r) => r.is_vrat === 1));
  assert.ok(rows.some((r) => /sabudana/i.test(r.title)), 'a sabudana dish surfaces for a sabudana pantry');
});

test('diet filter: veg only never returns egg / non-veg', async () => {
  const veg = await rankRecipes(db, base({ diet: 'veg', limit: 200 }), stapleIds);
  assert.ok(veg.every((r) => r.diet_type === 'veg'));
  const vegEgg = await rankRecipes(db, base({ diet: 'veg_egg', limit: 300, pantryIds: [id('egg'), id('bread'), id('butter')] }), stapleIds);
  assert.ok(vegEgg.every((r) => r.diet_type !== 'non-veg'));
  assert.ok(vegEgg.some((r) => r.diet_type === 'egg'));
});

test('exclude list: a recipe containing an excluded ingredient never appears', async () => {
  const exc = id('paneer');
  const rows = await rankRecipes(db, base({ excludedIds: [exc], limit: 200 }), stapleIds);
  assert.ok(rows.length > 0);
  for (const r of rows) {
    const has = q<{ n: number }>(`SELECT COUNT(*) n FROM recipe_ingredients WHERE recipe_id = ${r.id} AND ingredient_id = ${exc}`)[0].n;
    assert.equal(has, 0);
  }
});

test('expiring-soon boost lifts recipes that use the expiring ingredient to the top', async () => {
  const pantry = ['paneer', 'tomato', 'capsicum', 'butter', 'cashews', 'peas', 'curd'].map(id);
  const expiring = id('curd');
  const boosted = await rankRecipes(db, base({ pantryIds: pantry, expiringIds: [expiring] }), stapleIds);
  assert.ok(boosted[0].expiring_boost_score >= 1, 'top result uses the expiring item');
  const scores = boosted.map((r) => r.expiring_boost_score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a), 'expiring score is the primary sort key');
});

test('readiness filters: Ready (0 missing) and 1-2 missing', async () => {
  const ready = await rankRecipes(db, base({ missing: '0', limit: 200 }), stapleIds);
  assert.ok(ready.length > 0 && ready.every((r) => r.missing_count === 0));
  const almost = await rankRecipes(db, base({ missing: '1-2', limit: 200 }), stapleIds);
  assert.ok(almost.every((r) => r.missing_count >= 1 && r.missing_count <= 2));
});

test('countReady agrees with the full ranking', async () => {
  const f = base();
  const { ready, almost } = await countReady(db, f, stapleIds);
  const all = await rankRecipes(db, { ...f, limit: 9000 }, stapleIds);
  assert.equal(ready, all.filter((r) => r.missing_count <= 0).length);
  assert.equal(almost, all.filter((r) => r.missing_count >= 1 && r.missing_count <= 2).length);
});

test('assumed staples change the missing count (staples are not "missing" when assumed)', async () => {
  const pantry = ['paneer', 'tomato'].map(id);
  const withStaples = await rankRecipes(db, base({ pantryIds: pantry, limit: 300 }), stapleIds);
  const noStaples = await rankRecipes(db, base({ pantryIds: pantry, assumedIds: [], limit: 300 }), stapleIds);
  const a = new Map(withStaples.map((r) => [r.id, r.missing_count]));
  let fewer = 0;
  for (const r of noStaples) if (a.has(r.id) && (a.get(r.id) as number) < r.missing_count) fewer++;
  assert.ok(fewer > 0, 'assuming staples reduces missing counts');
});

// --------------------------------------------------------------- course strip + "use it up" rows
test('course filter returns only that course, for every course', async () => {
  for (const course of ['Breakfast', 'Main Course', 'Snack', 'Dessert', 'Side', 'Beverage']) {
    const rows = await rankRecipes(db, base({ course, limit: 100 }), stapleIds);
    assert.ok(rows.length > 0, `${course} has recipes`);
    assert.ok(rows.every((r) => r.course === course), `${course} filter is strict`);
  }
});

test('course + Jain mode + readiness combine', async () => {
  const rows = await rankRecipes(db, base({ course: 'Main Course', jain: true, missing: '1-2', limit: 100 }), stapleIds);
  assert.ok(rows.every((r) => r.course === 'Main Course' && r.is_jain === 1 && r.missing_count >= 1 && r.missing_count <= 2));
});

test('expiringOnly: every result uses a use-soon item; empty without one', async () => {
  const pantry = ['paneer', 'tomato', 'capsicum', 'butter', 'cashews', 'peas'].map(id);
  const rows = await rankRecipes(db, base({ pantryIds: pantry, expiringIds: [id('peas')], expiringOnly: true, limit: 100 }), stapleIds);
  assert.ok(rows.length > 0 && rows.every((r) => r.expiring_boost_score >= 1));
  const none = await rankRecipes(db, base({ pantryIds: pantry, expiringIds: [], expiringOnly: true }), stapleIds);
  assert.equal(none.length, 0);
});

test('every home section has results for a typical pantry (so no row is empty by accident)', async () => {
  const pantry = ['paneer', 'tomato', 'capsicum', 'butter', 'cashews', 'onion', 'garlic', 'rice', 'curd', 'peas'].map(id);
  const sections: Partial<RankFilters>[] = [
    { missing: '0' }, { missing: '1-2' }, { maxMinutes: 15 }, { appliance: 'one-pot' }, { appliance: 'tiffin' },
    { jain: true }, { vrat: true }, { cuisine: 'North Indian' }, { cuisine: 'South Indian' }, { cuisine: 'Indo-Chinese' }, {},
  ];
  for (const s of sections) {
    const rows = await rankRecipes(db, base({ pantryIds: pantry, ...s, limit: 10 }), stapleIds);
    assert.ok(rows.length > 0, `section ${JSON.stringify(s)} is non-empty`);
  }
});

// --------------------------------------------------------------- "Add 1 item" insight
test('unlock suggestion: is correct and brute-force verified', async () => {
  const f = base();
  const s = await bestUnlockIngredient(db, f, stapleIds);
  assert.ok(s && s.unlocks > 0);
  // brute force: count recipes that are exactly 1 missing and whose missing ingredient is s.ingredient
  const all = await rankRecipes(db, { ...f, limit: 9000 }, stapleIds);
  const best = new Map<number, number>();
  for (const r of all.filter((x) => x.missing_count === 1)) {
    const miss = q<{ ingredient_id: number }>(`SELECT ingredient_id FROM recipe_ingredients WHERE recipe_id = ${r.id}`)
      .map((x) => x.ingredient_id)
      .filter((i) => !f.assumedIds.includes(i) && !f.pantryIds.includes(i));
    best.set(miss[0], (best.get(miss[0]) ?? 0) + 1);
  }
  const top = Math.max(...best.values());
  assert.equal(s.unlocks, top, 'unlock count equals the brute-force maximum');
  assert.equal(best.get(s.ingredient.id), top);
});

test('unlock suggestion respects Jain / Vrat mode', async () => {
  for (let k = 0; k < 3; k++) {
    const jain = await bestUnlockIngredient(db, base({ jain: true }), stapleIds);
    assert.ok(!jain || jain.ingredient.is_jain_safe === 1);
  }
  const vrat = await bestUnlockIngredient(db, base({ vrat: true, pantryIds: ['sabudana', 'peanuts'].map(id) }), stapleIds);
  assert.ok(!vrat || vrat.ingredient.is_vrat_safe === 1);
});

// --------------------------------------------------------------- performance
test('query latency (desktop SQLite - phone will be slower)', async () => {
  const pantries = [['paneer', 'tomato', 'capsicum'], ['paneer', 'tomato', 'capsicum', 'butter', 'cashews', 'onion', 'garlic', 'rice']].map((p) => p.map(id));
  for (const pantry of pantries) {
    const times: number[] = [];
    for (let i = 0; i < 15; i++) {
      const t = performance.now();
      await rankRecipes(db, base({ pantryIds: pantry }), stapleIds);
      times.push(performance.now() - t);
    }
    times.sort((a, b) => a - b);
    console.log(`  rank   pantry=${pantry.length}: median ${times[7].toFixed(1)} ms, p90 ${times[13].toFixed(1)} ms`);
    const tu: number[] = [];
    for (let i = 0; i < 9; i++) {
      const t = performance.now();
      await bestUnlockIngredient(db, base({ pantryIds: pantry }), stapleIds);
      tu.push(performance.now() - t);
    }
    tu.sort((a, b) => a - b);
    console.log(`  unlock pantry=${pantry.length}: median ${tu[4].toFixed(1)} ms`);
  }
});

// --------------------------------------------------------------- detail + substitutions
test('recipe detail: ingredients, steps with timers, Jain swaps', async () => {
  const sample = q<{ id: number }>("SELECT id FROM recipes WHERE is_jain = 0 AND diet_type = 'veg' AND id IN (SELECT recipe_id FROM recipe_ingredients WHERE ingredient_id IN (SELECT id FROM ingredients WHERE canonical_name IN ('potato','onion'))) LIMIT 1")[0];
  const d = await getRecipeDetail(db, sample.id);
  assert.ok(d && d.ingredients.length >= 2 && d.steps.length >= 2);
  assert.ok(d.swaps.length > 0, 'non-Jain recipe with potato/onion gets Jain swap callouts');
  const withTimer = q<{ id: number }>("SELECT id FROM recipes WHERE instructions_json LIKE '%\"timer_secs\": 3%' LIMIT 1")[0];
  assert.ok(withTimer, 'timers were extracted from instructions');
  const seeds = await getRankedByIds(db, [1, 2, 3], base(), stapleIds);
  assert.equal(seeds.length, 3);
});

// --------------------------------------------------------------- voice / alias matching
const index = buildAliasIndex(await loadAliases(db));
const names = (text: string) => matchIngredients(text, index).map((i) => ingredients.find((x) => x.id === i)?.canonical_name);

test('voice matcher: Hinglish + English + fuzzy', () => {
  assert.deepEqual(names('paneer, tamatar aur jeera'), ['paneer', 'cumin']);
  assert.ok(names('I have aloo and pyaz and hari mirch').includes('potato'));
  assert.ok(names('I have aloo and pyaz and hari mirch').includes('onion'));
  assert.ok(names('I have aloo and pyaz and hari mirch').includes('green_chili'));
  assert.ok(names('some dahi and bhindi').includes('curd'));
  assert.ok(names('some dahi and bhindi').includes('okra'));
  assert.ok(names('panir and tomatto').includes('paneer'), 'fuzzy: panir -> paneer');
  assert.ok(names('green chilli and coconut milk').includes('coconut_milk'), 'longest phrase wins over coconut');
  assert.ok(!names('green chilli and coconut milk').includes('coconut'));
  assert.deepEqual(names('um uh hello'), []);
});

test('autocomplete suggestions', () => {
  const s = suggestIngredients('pane', index, 5).map((i) => ingredients.find((x) => x.id === i)?.canonical_name);
  assert.equal(s[0], 'paneer');
  assert.deepEqual(suggestIngredients('p', index), []);
});

// --------------------------------------------------------------- scaling helpers
test('serving scaler', () => {
  assert.equal(scaleLabel('250g Paneer, cubed', 250, 2), '500g Paneer, cubed');
  assert.equal(scaleLabel('1/2 cup Curd', 0.5, 2), '1 cup Curd');
  assert.equal(scaleLabel('1 1/2 tbsp Ghee', 1.5, 4), '6 tbsp Ghee');
  assert.equal(scaleLabel('2-3 tbsp Oil', 2, 2), '4-6 tbsp Oil');
  assert.equal(scaleLabel('Salt to taste', null, 4), 'Salt to taste');
  assert.equal(scaleLabel('3 Tomato, pureed', 3, 2), '6 Tomato, pureed');
  assert.equal(formatNumber(0.25), '1/4');
  assert.equal(formatNumber(2.5), '2 1/2');
  assert.equal(formatNumber(30), '30');
});
