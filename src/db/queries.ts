/**
 * Deterministic matching engine - every query runs on the bundled SQLite database, fully offline.
 *
 * Speed design: the heavy join is driven FROM the user's pantry through the covering index
 * `idx_ri_ingredient(ingredient_id, recipe_id)`, and per-recipe `ingredient_count` / `staple_mask`
 * (precomputed at build time) give the required-ingredient count without touching recipe_ingredients.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  ApplianceTag,
  Ingredient,
  JainSwap,
  RankFilters,
  RankedRecipe,
  RecipeDetail,
  RecipeIngredientRow,
  RecipeStep,
  UnlockSuggestion,
} from './types';

// ---------------------------------------------------------------- catalog

export async function loadIngredients(db: SQLiteDatabase): Promise<Ingredient[]> {
  return db.getAllAsync<Ingredient>('SELECT * FROM ingredients ORDER BY id');
}

/** ingredient_id -> number of recipes using it (drives the "popular first" chip order). */
export async function loadPopularity(db: SQLiteDatabase): Promise<Map<number, number>> {
  const rows = await db.getAllAsync<{ ingredient_id: number; n: number }>(
    'SELECT ingredient_id, COUNT(*) AS n FROM recipe_ingredients GROUP BY ingredient_id',
  );
  return new Map(rows.map((r) => [r.ingredient_id, r.n]));
}

export async function loadAliases(db: SQLiteDatabase): Promise<{ alias: string; ingredient_id: number }[]> {
  return db.getAllAsync('SELECT alias, ingredient_id FROM ingredient_aliases');
}

/** Pantry staples in id order: bit i of recipes.staple_mask corresponds to staples[i]. */
export async function loadStapleIds(db: SQLiteDatabase): Promise<number[]> {
  const rows = await db.getAllAsync<{ id: number }>('SELECT id FROM ingredients WHERE is_pantry_staple = 1 ORDER BY id');
  return rows.map((r) => r.id);
}

export async function recipeCount(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM recipes');
  return r?.n ?? 0;
}

// ---------------------------------------------------------------- ranking

interface Compiled {
  sql: string;
  params: Record<string, string | number>;
}

function maskOf(assumedIds: number[], stapleIds: number[]): number {
  let m = 0;
  stapleIds.forEach((id, bit) => {
    if (assumedIds.includes(id)) m |= 1 << bit;
  });
  return m;
}

/** SQL expression: number of ASSUMED staples used by the recipe (popcount of staple_mask & $amask). */
function assumedHitsExpr(stapleCount: number): string {
  const terms = Array.from({ length: stapleCount }, (_, i) => `(((r.staple_mask & $amask) >> ${i}) & 1)`);
  return terms.length ? terms.join(' + ') : '0';
}

function recipeFilterClause(f: RankFilters, params: Record<string, string | number>): string {
  const where: string[] = [];
  if (f.jain) where.push('r.is_jain = 1');
  if (f.vrat) where.push('r.is_vrat = 1');
  if (f.diet === 'veg') where.push("r.diet_type = 'veg'");
  else if (f.diet === 'veg_egg') where.push("r.diet_type IN ('veg','egg')");
  if (f.cuisine) {
    where.push('r.cuisine = $cuisine');
    params.$cuisine = f.cuisine;
  }
  if (f.appliance) {
    where.push('r.appliance_tags LIKE $appliance');
    params.$appliance = `%"${f.appliance}"%`;
  }
  if (f.course) {
    where.push('r.course = $course');
    params.$course = f.course;
  }
  if (f.maxMinutes) {
    where.push('r.prep_cook_mins <= $maxmins');
    params.$maxmins = f.maxMinutes;
  }
  if (f.search.trim()) {
    where.push('r.title LIKE $search');
    params.$search = `%${f.search.trim().replace(/[%_]/g, '')}%`;
  }
  if (f.excludedIds.length) {
    where.push('NOT EXISTS (SELECT 1 FROM recipe_ingredients x WHERE x.recipe_id = r.id AND x.ingredient_id IN (SELECT value FROM json_each($excluded)))');
    params.$excluded = JSON.stringify(f.excludedIds);
  }
  return where.length ? where.join(' AND ') : '1';
}

function compileRank(f: RankFilters, stapleIds: number[]): Compiled {
  const params: Record<string, string | number> = {
    $pantry: JSON.stringify(f.pantryIds),
    $assumed: JSON.stringify(f.assumedIds),
    $expiring: JSON.stringify(f.expiringIds),
    $amask: maskOf(f.assumedIds, stapleIds),
    $limit: f.limit,
    $offset: f.offset,
  };
  const required = `(r.ingredient_count - (${assumedHitsExpr(stapleIds.length)}))`;
  const missing = `(${required} - COALESCE(h.matched, 0))`;
  const filter = recipeFilterClause(f, params);
  let readiness = '1';
  if (f.pantryIds.length > 0) {
    if (f.missing === '0') readiness = `${missing} <= 0`;
    else if (f.missing === '1-2') readiness = `${missing} BETWEEN 1 AND 2`;
  }
  // With an empty pantry there is nothing to match: show curated + quick recipes first.
  if (f.expiringOnly) readiness += ' AND COALESCE(h.expiring_boost, 0) > 0';
  const order =
    f.pantryIds.length > 0
      ? `expiring_boost_score DESC, missing_count ASC, matched_count DESC, r.prep_cook_mins ASC, r.id ASC`
      : `(r.source = 'skriti-kitchen') DESC, r.prep_cook_mins ASC, r.id ASC`;

  const sql = `
WITH
pan(id) AS (SELECT value FROM json_each($pantry) WHERE value NOT IN (SELECT value FROM json_each($assumed))),
exp(id) AS (SELECT value FROM json_each($expiring)),
hits AS (
  SELECT ri.recipe_id AS rid, COUNT(*) AS matched, SUM(ri.ingredient_id IN (SELECT id FROM exp)) AS expiring_boost
  FROM pan CROSS JOIN recipe_ingredients AS ri INDEXED BY idx_ri_ingredient ON ri.ingredient_id = pan.id
  GROUP BY ri.recipe_id
)
SELECT r.id, r.title, r.cuisine, r.course, r.diet_type, r.is_jain, r.is_vrat, r.prep_cook_mins, r.servings,
       r.appliance_tags, r.leftover_next_dish, r.leftover_recipe_id, r.source,
       COALESCE(h.matched, 0) AS matched_count,
       ${required} AS required_count,
       ${missing} AS missing_count,
       COALESCE(h.expiring_boost, 0) AS expiring_boost_score
FROM recipes r LEFT JOIN hits h ON h.rid = r.id
WHERE ${filter} AND ${readiness}
ORDER BY ${order}
LIMIT $limit OFFSET $offset`;
  return { sql, params };
}

type RawRanked = Omit<RankedRecipe, 'appliance_tags'> & { appliance_tags: string | null };

function parseTags(raw: string | null): ApplianceTag[] {
  if (!raw) return [];
  try {
    return JSON.parse(raw) as ApplianceTag[];
  } catch {
    return [];
  }
}

/**
 * Set-overlap ranking. Order: expiring-soon boost, fewest missing, most matched, quickest.
 * Dietary shield (Jain / Vrat / diet) and the Exclude list are enforced in SQL, never in the UI.
 */
export async function rankRecipes(db: SQLiteDatabase, f: RankFilters, stapleIds: number[]): Promise<RankedRecipe[]> {
  const { sql, params } = compileRank(f, stapleIds);
  const rows = await db.getAllAsync<RawRanked>(sql, params);
  return rows.map((r) => ({ ...r, appliance_tags: parseTags(r.appliance_tags) }));
}

/** Count of dishes cookable right now (0 missing) - feeds the odometer. Ignores cuisine/appliance/search filters. */
export async function countReady(db: SQLiteDatabase, f: RankFilters, stapleIds: number[]): Promise<{ ready: number; almost: number }> {
  if (f.pantryIds.length === 0) return { ready: 0, almost: 0 };
  const base: RankFilters = { ...f, cuisine: null, appliance: null, maxMinutes: null, course: null, expiringOnly: false, search: '' };
  const params: Record<string, string | number> = {
    $pantry: JSON.stringify(f.pantryIds),
    $assumed: JSON.stringify(f.assumedIds),
    $amask: maskOf(f.assumedIds, stapleIds),
  };
  const filter = recipeFilterClause(base, params);
  const required = `(r.ingredient_count - (${assumedHitsExpr(stapleIds.length)}))`;
  const row = await db.getFirstAsync<{ ready: number | null; almost: number | null }>(
    `
WITH
pan(id) AS (SELECT value FROM json_each($pantry) WHERE value NOT IN (SELECT value FROM json_each($assumed))),
hits AS (
  SELECT ri.recipe_id AS rid, COUNT(*) AS matched FROM pan CROSS JOIN recipe_ingredients AS ri INDEXED BY idx_ri_ingredient ON ri.ingredient_id = pan.id GROUP BY ri.recipe_id
)
SELECT SUM(m <= 0) AS ready, SUM(m BETWEEN 1 AND 2) AS almost FROM (
  SELECT ${required} - COALESCE(h.matched, 0) AS m FROM recipes r LEFT JOIN hits h ON h.rid = r.id WHERE ${filter}
)`,
    params,
  );
  return { ready: row?.ready ?? 0, almost: row?.almost ?? 0 };
}

/**
 * "Add 1 item to unlock X dishes": the single un-owned ingredient that turns the most
 * missing_count = 1 recipes into missing_count = 0. Respects Jain / Vrat mode (never suggests
 * a forbidden ingredient), the diet filter and the Exclude list.
 */
export async function bestUnlockIngredient(db: SQLiteDatabase, f: RankFilters, stapleIds: number[]): Promise<UnlockSuggestion | null> {
  if (f.pantryIds.length === 0) return null;
  const base: RankFilters = { ...f, cuisine: null, appliance: null, maxMinutes: null, course: null, expiringOnly: false, search: '' };
  const params: Record<string, string | number> = {
    $pantry: JSON.stringify(f.pantryIds),
    $assumed: JSON.stringify(f.assumedIds),
    $amask: maskOf(f.assumedIds, stapleIds),
  };
  const filter = recipeFilterClause(base, params);
  const required = `(r.ingredient_count - (${assumedHitsExpr(stapleIds.length)}))`;
  const row = await db.getFirstAsync<Ingredient & { unlocks: number }>(
    `
WITH
pan(id) AS MATERIALIZED (SELECT value FROM json_each($pantry)),
asm(id) AS MATERIALIZED (SELECT value FROM json_each($assumed)),
hits AS MATERIALIZED (
  SELECT ri.recipe_id AS rid, COUNT(*) AS matched
  FROM (SELECT id FROM pan WHERE id NOT IN (SELECT id FROM asm)) p CROSS JOIN recipe_ingredients AS ri INDEXED BY idx_ri_ingredient ON ri.ingredient_id = p.id
  GROUP BY ri.recipe_id
),
cand AS MATERIALIZED (
  SELECT r.id AS rid FROM recipes r LEFT JOIN hits h ON h.rid = r.id
  WHERE ${filter} AND (${required} - COALESCE(h.matched, 0)) = 1
)
SELECT i.*, COUNT(*) AS unlocks
FROM cand JOIN recipe_ingredients ri ON ri.recipe_id = cand.rid
JOIN ingredients i ON i.id = ri.ingredient_id
WHERE ri.ingredient_id NOT IN (SELECT id FROM asm) AND ri.ingredient_id NOT IN (SELECT id FROM pan)
  ${f.jain ? 'AND i.is_jain_safe = 1' : ''} ${f.vrat ? 'AND i.is_vrat_safe = 1' : ''}
GROUP BY i.id ORDER BY unlocks DESC, i.id ASC LIMIT 1`,
    params,
  );
  if (!row) return null;
  const { unlocks, ...ingredient } = row;
  return { ingredient, unlocks };
}

// ---------------------------------------------------------------- detail

export async function getRecipeDetail(db: SQLiteDatabase, id: number): Promise<RecipeDetail | null> {
  const r = await db.getFirstAsync<{
    id: number; title: string; cuisine: string; course: string | null; diet_type: 'veg' | 'egg' | 'non-veg';
    is_jain: number; is_vrat: number; prep_cook_mins: number; servings: number; appliance_tags: string | null;
    leftover_next_dish: string | null; leftover_recipe_id: number | null; pairing: string | null; source: string | null;
    source_url: string | null; instructions_json: string; extra_ingredients_json: string | null;
  }>('SELECT * FROM recipes WHERE id = ?', [id]);
  if (!r) return null;

  const ingredients = await db.getAllAsync<RecipeIngredientRow>(
    `SELECT ri.ingredient_id, i.canonical_name, i.display_name, i.category, i.icon_key, ri.quantity_num, ri.unit, ri.raw_label,
            i.is_pantry_staple, i.is_jain_safe, i.is_vrat_safe, i.avg_cost_inr
     FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
     WHERE ri.recipe_id = ?
     ORDER BY i.is_pantry_staple ASC, i.category, i.display_name`,
    [id],
  );

  const swaps = await db.getAllAsync<JainSwap>(
    `SELECT js.ingredient_id, i.display_name AS from_name, t.display_name AS to_name, js.swap_text, js.note
     FROM recipe_ingredients ri
     JOIN jain_substitutions js ON js.ingredient_id = ri.ingredient_id
     JOIN ingredients i ON i.id = js.ingredient_id
     LEFT JOIN ingredients t ON t.id = js.substitute_ingredient_id
     WHERE ri.recipe_id = ?`,
    [id],
  );

  let leftoverTitle: string | null = null;
  if (r.leftover_recipe_id) {
    const l = await db.getFirstAsync<{ title: string }>('SELECT title FROM recipes WHERE id = ?', [r.leftover_recipe_id]);
    leftoverTitle = l?.title ?? null;
  }

  let steps: RecipeStep[] = [];
  let extras: string[] = [];
  try {
    steps = JSON.parse(r.instructions_json) as RecipeStep[];
    extras = r.extra_ingredients_json ? (JSON.parse(r.extra_ingredients_json) as string[]) : [];
  } catch {
    /* corrupt JSON is treated as empty */
  }

  return {
    id: r.id,
    title: r.title,
    cuisine: r.cuisine,
    course: r.course,
    diet_type: r.diet_type,
    is_jain: r.is_jain,
    is_vrat: r.is_vrat,
    prep_cook_mins: r.prep_cook_mins,
    servings: r.servings,
    appliance_tags: parseTags(r.appliance_tags),
    leftover_next_dish: r.leftover_next_dish,
    leftover_recipe_id: r.leftover_recipe_id,
    leftover_recipe_title: leftoverTitle,
    pairing: r.pairing,
    source: r.source,
    source_url: r.source_url,
    steps,
    extras,
    ingredients,
    swaps,
  };
}

/** Light card data for recipes by id (saved list, planner, deck) - with match numbers for the current pantry. */
export async function getRankedByIds(db: SQLiteDatabase, ids: number[], f: RankFilters, stapleIds: number[]): Promise<RankedRecipe[]> {
  if (ids.length === 0) return [];
  const params: Record<string, string | number> = {
    $pantry: JSON.stringify(f.pantryIds),
    $assumed: JSON.stringify(f.assumedIds),
    $expiring: JSON.stringify(f.expiringIds),
    $amask: maskOf(f.assumedIds, stapleIds),
    $ids: JSON.stringify(ids),
  };
  const required = `(r.ingredient_count - (${assumedHitsExpr(stapleIds.length)}))`;
  const rows = await db.getAllAsync<RawRanked>(
    `
WITH
pan(id) AS (SELECT value FROM json_each($pantry) WHERE value NOT IN (SELECT value FROM json_each($assumed))),
exp(id) AS (SELECT value FROM json_each($expiring)),
hits AS (
  SELECT ri.recipe_id AS rid, COUNT(*) AS matched, SUM(ri.ingredient_id IN (SELECT id FROM exp)) AS expiring_boost
  FROM pan CROSS JOIN recipe_ingredients AS ri INDEXED BY idx_ri_ingredient ON ri.ingredient_id = pan.id
  WHERE ri.recipe_id IN (SELECT value FROM json_each($ids))
  GROUP BY ri.recipe_id
)
SELECT r.id, r.title, r.cuisine, r.course, r.diet_type, r.is_jain, r.is_vrat, r.prep_cook_mins, r.servings,
       r.appliance_tags, r.leftover_next_dish, r.leftover_recipe_id, r.source,
       COALESCE(h.matched, 0) AS matched_count, ${required} AS required_count,
       (${required} - COALESCE(h.matched, 0)) AS missing_count, COALESCE(h.expiring_boost, 0) AS expiring_boost_score
FROM recipes r LEFT JOIN hits h ON h.rid = r.id
WHERE r.id IN (SELECT value FROM json_each($ids))`,
    params,
  );
  const byId = new Map(rows.map((r) => [r.id, { ...r, appliance_tags: parseTags(r.appliance_tags) } as RankedRecipe]));
  return ids.map((id) => byId.get(id)).filter((r): r is RankedRecipe => !!r);
}

/** Full Jain substitution reference (Settings screen). */
export async function loadSwapTable(db: SQLiteDatabase): Promise<{ from_name: string; to_name: string | null; swap_text: string; note: string | null; icon_key: string }[]> {
  return db.getAllAsync(
    `SELECT i.display_name AS from_name, i.icon_key AS icon_key, t.display_name AS to_name, js.swap_text, js.note
     FROM jain_substitutions js
     JOIN ingredients i ON i.id = js.ingredient_id
     LEFT JOIN ingredients t ON t.id = js.substitute_ingredient_id
     ORDER BY i.category, i.display_name`,
  );
}

/** Random recipe from the currently-allowed pool, preferring cookable ones (used by "Surprise me"). */
export async function randomRecipeIds(db: SQLiteDatabase, f: RankFilters, stapleIds: number[], n: number): Promise<RankedRecipe[]> {
  const pool = await rankRecipes(db, { ...f, limit: 120, offset: 0, missing: 'all' }, stapleIds);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}
