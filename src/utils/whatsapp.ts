import { Share } from 'react-native';
import type { GroceryRow } from '@/db/types';
import { AISLES } from '@/db/userStore';
import { combineQuantities } from './format';

/** Formats the grocery list for WhatsApp (bold aisle headers, checkmarks) signed "Sent from Skriti". */
export function groceryMessage(items: GroceryRow[]): string {
  const lines: string[] = ['*Skriti Grocery List*', ''];
  const byAisle = new Map<string, GroceryRow[]>();
  for (const it of items) {
    const list = byAisle.get(it.aisle) ?? [];
    list.push(it);
    byAisle.set(it.aisle, list);
  }
  const order = [...AISLES, ...[...byAisle.keys()].filter((a) => !(AISLES as readonly string[]).includes(a))];
  for (const aisle of order) {
    const list = byAisle.get(aisle);
    if (!list?.length) continue;
    lines.push(`*${aisle}*`);
    for (const it of list) {
      const amount = combineQuantities(it.sources);
      lines.push(`${it.checked ? '☑' : '☐'} ${it.label}${amount ? ` - ${amount}` : ''}`);
    }
    lines.push('');
  }
  lines.push('— Sent from Skriti');
  return lines.join('\n');
}

/** Opens the native share sheet (WhatsApp is one tap away) with the formatted list. */
export async function shareGrocery(items: GroceryRow[]): Promise<void> {
  await Share.share({ message: groceryMessage(items) });
}
