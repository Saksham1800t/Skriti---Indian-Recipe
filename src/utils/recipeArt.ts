import { colors } from '@/theme/m3Tokens';

export interface RecipeArt {
  icon: string;
  tint: string;
  bg: string;
}

const TERRA: Pick<RecipeArt, 'tint' | 'bg'> = { tint: colors.primary, bg: colors.primaryContainer };
const SAFFRON: Pick<RecipeArt, 'tint' | 'bg'> = { tint: colors.tertiary, bg: colors.tertiaryContainer };
const LEAF: Pick<RecipeArt, 'tint' | 'bg'> = { tint: colors.jainSuccess, bg: colors.jainContainer };

/** Flat vector "plate" art for a recipe card - a Material Symbol on a tonal tile, chosen deterministically. */
export function recipeArt(cuisine: string, course: string | null, isJain: boolean, title = ''): RecipeArt {
  const t = title.toLowerCase();
  if (course === 'Dessert') return { icon: 'icecream', ...SAFFRON };
  if (course === 'Beverage') return { icon: 'local_cafe', ...SAFFRON };
  if (course === 'Breakfast') return { icon: 'breakfast_dining', ...SAFFRON };
  if (/(rice|pulao|biryani|khichdi|poha)/.test(t)) return { icon: 'rice_bowl', ...(isJain ? LEAF : SAFFRON) };
  if (/(pasta|noodle|spaghetti|macaroni)/.test(t)) return { icon: 'ramen_dining', ...TERRA };
  if (/(pizza)/.test(t)) return { icon: 'local_pizza', ...TERRA };
  if (/(soup|dal|sambar|rasam)/.test(t)) return { icon: 'soup_kitchen', ...(isJain ? LEAF : TERRA) };
  if (/(taco|quesadilla|wrap|roll)/.test(t)) return { icon: 'tapas', ...TERRA };
  if (/(sandwich|burger|pav)/.test(t)) return { icon: 'lunch_dining', ...TERRA };
  if (/(egg)/.test(t)) return { icon: 'egg_alt', ...SAFFRON };
  if (/(fish|prawn|shrimp)/.test(t)) return { icon: 'set_meal', ...TERRA };
  if (/(salad|raita)/.test(t)) return { icon: 'eco', ...LEAF };
  if (course === 'Snack') return { icon: 'bakery_dining', ...SAFFRON };
  if (course === 'Side') return { icon: 'spa', ...LEAF };
  switch (cuisine) {
    case 'Indo-Chinese':
      return { icon: 'takeout_dining', ...TERRA };
    case 'Italian':
      return { icon: 'dinner_dining', ...TERRA };
    case 'Mexican':
      return { icon: 'tapas', ...TERRA };
    case 'Thai':
      return { icon: 'ramen_dining', ...SAFFRON };
    case 'South Indian':
    case 'Chettinad':
      return { icon: 'rice_bowl', ...SAFFRON };
    case 'Gujarati':
      return { icon: 'bakery_dining', ...SAFFRON };
    default:
      return { icon: 'skillet', ...(isJain ? LEAF : TERRA) };
  }
}

/** UI display names for stored cuisine values. */
export const CUISINE_LABEL: Record<string, string> = {
  Bengali: 'Bengali & East',
  Maharashtrian: 'Maharashtrian & Goan',
  'Pan-Indian': 'Pan-Indian',
};
export const cuisineLabel = (c: string) => CUISINE_LABEL[c] ?? c;

/** Regional passport stamps shown in Saved. Order = display order. */
export const PASSPORT_REGIONS: { cuisine: string; icon: string }[] = [
  { cuisine: 'North Indian', icon: 'skillet' },
  { cuisine: 'South Indian', icon: 'rice_bowl' },
  { cuisine: 'Gujarati', icon: 'bakery_dining' },
  { cuisine: 'Rajasthani', icon: 'outdoor_grill' },
  { cuisine: 'Bengali', icon: 'set_meal' },
  { cuisine: 'Maharashtrian', icon: 'lunch_dining' },
  { cuisine: 'Chettinad', icon: 'local_fire_department' },
  { cuisine: 'Indo-Chinese', icon: 'takeout_dining' },
  { cuisine: 'Italian', icon: 'local_pizza' },
  { cuisine: 'Mexican', icon: 'tapas' },
  { cuisine: 'Thai', icon: 'ramen_dining' },
  { cuisine: 'Continental', icon: 'dinner_dining' },
];

export const CUISINE_FILTERS = ['North Indian', 'South Indian', 'Gujarati', 'Rajasthani', 'Bengali', 'Maharashtrian', 'Chettinad', 'Pan-Indian', 'Indo-Chinese', 'Italian', 'Mexican', 'Thai', 'Continental'];
