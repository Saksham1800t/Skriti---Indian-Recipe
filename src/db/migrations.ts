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
