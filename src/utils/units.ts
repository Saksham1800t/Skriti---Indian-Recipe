/** Offline Indian-kitchen density converter (Cups <-> Grams <-> tbsp). 1 cup = 240 ml = 16 tbsp = 48 tsp. */
export interface DensityItem {
  key: string;
  label: string;
  iconKey: string;
  gramsPerCup: number;
}

export const DENSITIES: DensityItem[] = [
  { key: 'atta', label: 'Whole Wheat Atta', iconKey: 'atta', gramsPerCup: 120 },
  { key: 'besan', label: 'Besan (Gram Flour)', iconKey: 'besan', gramsPerCup: 95 },
  { key: 'rice', label: 'Basmati Rice (Raw)', iconKey: 'rice', gramsPerCup: 185 },
  { key: 'ghee', label: 'Desi Ghee / Butter', iconKey: 'ghee', gramsPerCup: 225 },
  { key: 'paneer', label: 'Crumbled Paneer', iconKey: 'paneer', gramsPerCup: 150 },
  { key: 'sugar', label: 'Granulated Sugar', iconKey: 'sugar', gramsPerCup: 200 },
];

export type ConvUnit = 'cup' | 'g' | 'tbsp';

const TBSP_PER_CUP = 16;

export function convert(item: DensityItem, value: number, from: ConvUnit): Record<ConvUnit, number> {
  const cups = from === 'cup' ? value : from === 'g' ? value / item.gramsPerCup : value / TBSP_PER_CUP;
  return { cup: cups, g: cups * item.gramsPerCup, tbsp: cups * TBSP_PER_CUP };
}
