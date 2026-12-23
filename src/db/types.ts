export type DietFilter = 'veg' | 'veg_egg' | 'all';
export type MissingFilter = 'all' | '0' | '1-2';
export type ApplianceTag = 'no-oven' | 'one-pot' | 'tiffin' | 'stovetop';

export interface Ingredient {
  id: number;
  canonical_name: string;
  display_name: string;
  category: string;
  icon_key: string;
  is_pantry_staple: number;
  is_jain_safe: number;
  is_vrat_safe: number;
  avg_cost_inr: number;
}

export interface RecipeStep {
  step: number;
  text: string;
  timer_secs: number | null;
}

/** A recipe plus its pantry-match numbers, as returned by the ranking query. */
export interface RankedRecipe {
  id: number;
  title: string;
  cuisine: string;
  course: string | null;
  diet_type: 'veg' | 'egg' | 'non-veg';
  is_jain: number;
  is_vrat: number;
  prep_cook_mins: number;
  servings: number;
  appliance_tags: ApplianceTag[];
  leftover_next_dish: string | null;
  leftover_recipe_id: number | null;
  source: string | null;
  matched_count: number;
  required_count: number;
  missing_count: number;
  expiring_boost_score: number;
}

export interface RecipeIngredientRow {
  ingredient_id: number;
  canonical_name: string;
  display_name: string;
  category: string;
  icon_key: string;
  quantity_num: number | null;
  unit: string | null;
  raw_label: string;
  is_pantry_staple: number;
  is_jain_safe: number;
  is_vrat_safe: number;
  avg_cost_inr: number;
}

export interface JainSwap {
  ingredient_id: number;
  from_name: string;
  to_name: string | null;
  swap_text: string;
  note: string | null;
}

export interface RecipeDetail {
  id: number;
  title: string;
  cuisine: string;
  course: string | null;
  diet_type: 'veg' | 'egg' | 'non-veg';
  is_jain: number;
  is_vrat: number;
  prep_cook_mins: number;
  servings: number;
  appliance_tags: ApplianceTag[];
  leftover_next_dish: string | null;
  leftover_recipe_id: number | null;
  leftover_recipe_title: string | null;
  pairing: string | null;
  source: string | null;
  source_url: string | null;
  steps: RecipeStep[];
  extras: string[];
  ingredients: RecipeIngredientRow[];
  swaps: JainSwap[];
}

export interface RankFilters {
  pantryIds: number[];
  assumedIds: number[];
  expiringIds: number[];
  excludedIds: number[];
  jain: boolean;
  vrat: boolean;
  diet: DietFilter;
  cuisine: string | null;
  appliance: ApplianceTag | null;
  maxMinutes: number | null;
  /** Course label (Breakfast / Main Course / Snack / Dessert / Side / Beverage) or null for all. */
  course: string | null;
  /** Only recipes that use at least one "use soon" pantry item (the Use it up row). */
  expiringOnly: boolean;
  missing: MissingFilter;
  search: string;
  limit: number;
  offset: number;
}

export interface UnlockSuggestion {
  ingredient: Ingredient;
  unlocks: number;
}

export interface SavedRow {
  recipe_id: number;
  folder_name: string;
  personal_note: string | null;
  saved_at: number;
}

/** Which recipe put an item on the list, and how much it needs. */
export interface GrocerySource {
  recipe_id: number;
  recipe_title: string;
  quantity_num: number | null;
  unit: string | null;
}

export interface GroceryRow {
  id: number;
  label: string;
  aisle: string;
  checked: number;
  /** Catalog ingredient, when known: used to combine items and to move bought ones into the pantry. */
  ingredient_id: number | null;
  sources: GrocerySource[];
}

export interface JournalRow {
  id: number;
  recipe_id: number;
  recipe_title: string;
  cuisine: string;
  photo_uri: string | null;
  rating: 'nailed_it' | 'more_spice' | null;
  rescued_count: number;
  saved_inr: number;
  cooked_at: number;
}
