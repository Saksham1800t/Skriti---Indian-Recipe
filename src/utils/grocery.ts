import type { SQLiteDatabase } from 'expo-sqlite';
import type { RecipeDetail, RecipeIngredientRow } from '@/db/types';
import { addGrocery, aisleFor } from '@/db/userStore';

/** Ingredients the user still needs: not in the pantry and not an assumed staple. */
export function missingFor(d: Pick<RecipeDetail, 'ingredients'>, pantry: Set<number>, assumed: Set<number>): RecipeIngredientRow[] {
  return d.ingredients.filter((i) => !pantry.has(i.ingredient_id) && !assumed.has(i.ingredient_id));
}

/** Adds missing ingredients to the grocery list (aisle-grouped, de-duplicated). Returns the number added. */
export async function addIngredientsToGrocery(db: SQLiteDatabase, rows: RecipeIngredientRow[]): Promise<number> {
  return addGrocery(
    db,
    rows.map((r) => ({ label: r.display_name, aisle: aisleFor({ category: r.category, canonical_name: r.canonical_name }) })),
  );
}
