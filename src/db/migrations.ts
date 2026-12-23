/**
 * One-time changes to an already-installed database. The recipe database is copied to the phone on first
 * launch and never overwritten (that would wipe the pantry, cookbook and journal), so data corrections
 * are applied in place and recorded in PRAGMA user_version.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

/** version 2 = corrected course labels (scripts/course_rules.py). */
export const DATA_VERSION = 2;

export async function applyDataFixes(db: SQLiteDatabase, courseFixes: Record<string, number[]>): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) >= DATA_VERSION) return;
  await db.withTransactionAsync(async () => {
    for (const [course, ids] of Object.entries(courseFixes)) {
      // family recipes are the user's own - never touched
      await db.runAsync(
        "UPDATE recipes SET course = ? WHERE id IN (SELECT value FROM json_each(?)) AND COALESCE(source, '') <> 'family' AND course IS NOT ?",
        [course, JSON.stringify(ids), course],
      );
    }
    await db.execAsync(`PRAGMA user_version = ${DATA_VERSION}`);
  });
}

/**
 * Grocery lines remember their ingredient and the recipes that asked for them. Installs from before this
 * get the column added, and existing lines are matched to ingredients by name. Safe to run every launch.
 */
export async function ensureGrocerySchema(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS grocery_sources (
      item_id INTEGER NOT NULL,
      recipe_id INTEGER NOT NULL,
      recipe_title TEXT NOT NULL,
      quantity_num REAL,
      unit TEXT,
      PRIMARY KEY (item_id, recipe_id)
    );
  `);
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(grocery_items)');
  if (columns.some((c) => c.name === 'ingredient_id')) return;
  await db.execAsync('ALTER TABLE grocery_items ADD COLUMN ingredient_id INTEGER');
  await db.execAsync('UPDATE grocery_items SET ingredient_id = (SELECT id FROM ingredients WHERE lower(display_name) = lower(grocery_items.label))');
}
