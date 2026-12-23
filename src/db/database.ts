import type { SQLiteDatabase } from 'expo-sqlite';
import { COURSE_FIXES } from './courseFixes.generated';
import { applyDataFixes, ensureGrocerySchema } from './migrations';

/**
 * The pre-built, indexed recipe database (scripts/build_recipes_db.py). expo-sqlite copies this asset
 * to the app's document directory on first launch. Bump the version suffix when you ship a rebuilt
 * database so installs pick it up (user tables are recreated empty - export before bumping).
 */
export const DB_NAME = 'skriti_recipes_v1.db';
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const DB_ASSET: number = require('../../assets/db/recipes.db');

/** Local user-state tables (created on first launch next to the static recipe tables). */
const USER_SCHEMA = `
CREATE TABLE IF NOT EXISTS user_pantry (
  ingredient_id INTEGER PRIMARY KEY REFERENCES ingredients(id),
  is_expiring INTEGER NOT NULL DEFAULT 0,
  added_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_excluded_ingredients (
  ingredient_id INTEGER PRIMARY KEY REFERENCES ingredients(id)
);
CREATE TABLE IF NOT EXISTS user_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS saved_recipes (
  recipe_id INTEGER PRIMARY KEY,
  folder_name TEXT DEFAULT 'All Saved',
  personal_note TEXT,
  saved_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS grocery_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  aisle TEXT NOT NULL,
  checked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS meal_plan (
  day_slot TEXT PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id)
);
CREATE TABLE IF NOT EXISTS cooked_journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id INTEGER NOT NULL,
  recipe_title TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  photo_uri TEXT,
  rating TEXT,
  rescued_count INTEGER DEFAULT 0,
  saved_inr INTEGER DEFAULT 0,
  cooked_at INTEGER NOT NULL
);
`;

export const DEFAULT_SETTINGS: Record<string, string> = {
  jain_mode: '0',
  vrat_mode: '0',
  default_diet: 'veg',
  // assumed_staples is seeded on first launch from the catalog's pantry staples (see onInitDatabase)
};

/** SQLiteProvider `onInit`: pragmas, user tables, default settings. Idempotent. */
export async function onInitDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;');
  await db.execAsync(USER_SCHEMA);
  await applyDataFixes(db, COURSE_FIXES);
  await ensureGrocerySchema(db);
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.runAsync('INSERT OR IGNORE INTO user_settings(key, value) VALUES (?, ?)', [key, value]);
  }
  const has = await db.getFirstAsync<{ value: string }>("SELECT value FROM user_settings WHERE key = 'assumed_staples'");
  if (!has) {
    const staples = await db.getAllAsync<{ id: number }>('SELECT id FROM ingredients WHERE is_pantry_staple = 1 ORDER BY id');
    await db.runAsync("INSERT INTO user_settings(key, value) VALUES ('assumed_staples', ?)", [JSON.stringify(staples.map((s) => s.id))]);
  }
}
