/**
 * Offline ingredient recognition for typed search and on-device voice dictation.
 * Longest-phrase-first lookup against ingredient_aliases, then a small edit-distance fallback so
 * "panir", "jira" or "tomatto" still resolve. No network, no model - just string maths.
 */

export interface AliasRow {
  alias: string;
  ingredient_id: number;
}

export interface AliasIndex {
  /** token-sequence key ("green chilli") -> ingredient id */
  phrases: Map<string, number>;
  /** single-token aliases for fuzzy matching */
  singles: { token: string; id: number }[];
  /** consonant skeleton ("panir" and "paneer" both -> "pnr") -> ingredient id, or -1 when ambiguous */
  skeletons: Map<string, number>;
  maxWords: number;
  /** all aliases lower-cased, for autocomplete */
  all: { alias: string; id: number }[];
}

const tokenize = (s: string): string[] => s.toLowerCase().replace(/&/g, ' and ').match(/[a-z0-9]+/g) ?? [];

/** First letter + consonants, duplicate letters collapsed: a cheap phonetic key for Hinglish spellings. */
export function skeleton(token: string): string {
  const rest = token.slice(1).replace(/[aeiouy]/g, '');
  return (token[0] + rest).replace(/(.)+/g, '$1');
}

export function buildAliasIndex(rows: AliasRow[]): AliasIndex {
  const skeletons = new Map<string, number>();
  const phrases = new Map<string, number>();
  const singles: { token: string; id: number }[] = [];
  const all: { alias: string; id: number }[] = [];
  let maxWords = 1;
  for (const row of rows) {
    const t = tokenize(row.alias);
    if (!t.length) continue;
    const key = t.join(' ');
    if (!phrases.has(key)) phrases.set(key, row.ingredient_id);
    if (t.length === 1 && t[0].length >= 4) {
      singles.push({ token: t[0], id: row.ingredient_id });
      const sk = skeleton(t[0]);
      const prev = skeletons.get(sk);
      if (prev === undefined) skeletons.set(sk, row.ingredient_id);
      else if (prev !== row.ingredient_id) skeletons.set(sk, -1);
    }
    maxWords = Math.max(maxWords, t.length);
    all.push({ alias: key, id: row.ingredient_id });
  }
  return { phrases, singles, skeletons, maxWords, all };
}

function levenshtein(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = i - 1;
    prev[0] = i;
    let rowMin = prev[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
      rowMin = Math.min(rowMin, prev[j]);
    }
    if (rowMin > max) return max + 1;
  }
  return prev[b.length];
}

function lookup(index: AliasIndex, gram: string[]): number | undefined {
  const exact = index.phrases.get(gram.join(' '));
  if (exact !== undefined) return exact;
  const last = gram[gram.length - 1];
  const variants: string[] = [];
  if (last.endsWith('ies') && last.length > 4) variants.push(last.slice(0, -3) + 'y');
  if (last.endsWith('es') && last.length > 3) variants.push(last.slice(0, -2));
  if (last.endsWith('s') && last.length > 3) variants.push(last.slice(0, -1));
  for (const v of variants) {
    const hit = index.phrases.get([...gram.slice(0, -1), v].join(' '));
    if (hit !== undefined) return hit;
  }
  return undefined;
}

const FILLER = new Set(['and', 'with', 'some', 'a', 'an', 'the', 'i', 'have', 'got', 'also', 'plus', 'then', 'of', 'my', 'is', 'are', 'there', 'in', 'fridge', 'pantry', 'kitchen', 'ingredients', 'add', 'please', 'has', 'we', 'me']);

/** Extract ingredient ids from free text (a voice transcript or a comma list). Order-preserving, de-duplicated. */
export function matchIngredients(text: string, index: AliasIndex, fuzzy = true): number[] {
  const toks = tokenize(text);
  const found: number[] = [];
  let i = 0;
  while (i < toks.length) {
    let hit: number | undefined;
    let used = 1;
    for (let n = Math.min(index.maxWords, toks.length - i); n >= 1; n--) {
      const id = lookup(index, toks.slice(i, i + n));
      if (id !== undefined) {
        hit = id;
        used = n;
        break;
      }
    }
    if (hit === undefined && fuzzy && toks[i].length >= 4 && !FILLER.has(toks[i])) {
      const t = toks[i];
      const tol = t.length >= 8 ? 2 : 1;
      let best: { id: number; d: number } | null = null;
      for (const s of index.singles) {
        if (s.token[0] !== t[0]) continue;
        const d = levenshtein(t, s.token, tol);
        if (d <= tol && (!best || d < best.d)) best = { id: s.id, d };
        if (best?.d === 1 && tol === 1) break;
      }
      if (best) hit = best.id;
      else {
        const sk = skeleton(t);
        const byShape = sk.length >= 3 ? index.skeletons.get(sk) : undefined;
        if (byShape !== undefined && byShape !== -1) hit = byShape;
      }
    }
    if (hit !== undefined && !found.includes(hit)) found.push(hit);
    i += used;
  }
  return found;
}

/** Autocomplete: ingredient ids whose alias starts with / contains the query. Prefix hits rank first. */
export function suggestIngredients(query: string, index: AliasIndex, limit = 8): number[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const starts: number[] = [];
  const wordStarts: number[] = [];
  const contains: number[] = [];
  const seen = new Set<number>();
  for (const a of index.all) {
    if (seen.has(a.id)) continue;
    if (a.alias.startsWith(q)) {
      starts.push(a.id);
      seen.add(a.id);
    } else if (a.alias.includes(' ' + q)) {
      wordStarts.push(a.id);
      seen.add(a.id);
    } else if (q.length >= 3 && a.alias.includes(q)) {
      contains.push(a.id);
      seen.add(a.id);
    }
  }
  return [...starts, ...wordStarts, ...contains].slice(0, limit);
}

/** The ingredient a whole typed item names ("dhaniya", "tomatoes"), or undefined. No guessing: "dish soap" stays unknown. */
export function exactIngredient(text: string, index: AliasIndex): number | undefined {
  const toks = tokenize(text);
  return toks.length && toks.length <= index.maxWords ? lookup(index, toks) : undefined;
}
