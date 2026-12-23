import type { SQLiteDatabase } from 'expo-sqlite';
import type { RecipeDetail, RecipeIngredientRow } from '@/db/types';
import { addGrocery, aisleFor } from '@/db/userStore';

/** Ingredients the user still needs: not in the pantry and not an assumed staple. */
export function missingFor(d: Pick<RecipeDetail, 'ingredients'>, pantry: Set<number>, assumed: Set<number>): RecipeIngredientRow[] {
  return d.ingredients.filter((i) => !pantry.has(i.ingredient_id) && !assumed.has(i.ingredient_id));
}

/**
 * Adds a recipe's missing ingredients, remembering the recipe and how much it needs.
 * `multiplier` is the serving scale, or the number of times the dish is planned this week.
 */
export async function addIngredientsToGrocery(
  db: SQLiteDatabase,
  rows: RecipeIngredientRow[],
  recipe: { id: number; title: string },
  multiplier = 1,
): Promise<{ added: number; updated: number }> {
  return addGrocery(
    db,
    rows.map((r) => ({
      label: r.display_name,
      aisle: aisleFor({ category: r.category, canonical_name: r.canonical_name }),
      ingredientId: r.ingredient_id,
      source: {
        recipe_id: recipe.id,
        recipe_title: recipe.title,
        quantity_num: r.quantity_num == null ? null : r.quantity_num * multiplier,
        unit: r.unit,
      },
    })),
  );
}

/** "Added 3 items, updated 1" style summary for a toast. */
export function grocerySummary({ added, updated }: { added: number; updated: number }): string {
  if (!added && !updated) return 'Those items are already on your list';
  const parts = [added ? `added ${added} item${added > 1 ? 's' : ''}` : '', updated ? `updated ${updated}` : ''].filter(Boolean);
  return `Grocery list: ${parts.join(', ')}`;
}
