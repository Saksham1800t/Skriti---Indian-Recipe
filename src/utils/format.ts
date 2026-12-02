const FRACTIONS: [number, string][] = [
  [0.125, '1/8'],
  [0.25, '1/4'],
  [1 / 3, '1/3'],
  [0.5, '1/2'],
  [2 / 3, '2/3'],
  [0.75, '3/4'],
];

/** 0.5 -> "1/2", 2.25 -> "2 1/4", 12 -> "12". Quantities scale cleanly for the 1x / 2x / 4x stepper. */
export function formatNumber(n: number): string {
  if (!isFinite(n)) return '';
  if (n >= 20) return String(Math.round(n));
  const whole = Math.floor(n + 1e-6);
  const frac = n - whole;
  if (frac < 0.06) return String(whole || 0);
  if (frac > 0.94) return String(whole + 1);
  let best = FRACTIONS[0];
  for (const f of FRACTIONS) if (Math.abs(f[0] - frac) < Math.abs(best[0] - frac)) best = f;
  if (Math.abs(best[0] - frac) > 0.07) return (Math.round(n * 10) / 10).toString();
  return whole ? `${whole} ${best[1]}` : best[1];
}

const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?(?:\s*[½¼¾⅓⅔⅛])?|[½¼¾⅓⅔⅛])`;
const LEADING_RANGE = new RegExp(`^\\s*(${NUM})\\s*(?:-|–|to)\\s*(${NUM})`);
const LEADING_NUM = new RegExp(`^\\s*(${NUM})`);
const UNI: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

function parseNum(raw: string): number {
  const s = raw.trim();
  const last = s[s.length - 1];
  if (UNI[last] !== undefined) {
    const base = s.slice(0, -1).trim();
    return (base ? parseFloat(base) : 0) + UNI[last];
  }
  if (s.includes(' ')) {
    const [w, f] = s.split(/\s+/);
    const [a, b] = f.split('/');
    return parseFloat(w) + parseFloat(a) / parseFloat(b);
  }
  if (s.includes('/')) {
    const [a, b] = s.split('/');
    return parseFloat(a) / parseFloat(b);
  }
  return parseFloat(s);
}

/** Scales the leading quantity (or range) of an ingredient label: "200g Paneer, cubed" x2 -> "400g Paneer, cubed". */
export function scaleLabel(label: string, quantityNum: number | null, mult: number): string {
  if (quantityNum == null || mult === 1) return label;
  const range = label.match(LEADING_RANGE);
  if (range) {
    const a = formatNumber(parseNum(range[1]) * mult);
    const b = formatNumber(parseNum(range[2]) * mult);
    return label.replace(range[0], `${a}-${b}`);
  }
  const m = label.match(LEADING_NUM);
  if (!m) return label;
  const scaled = formatNumber(quantityNum * mult);
  // keep the original spacing between the number and what follows ("250g" stays glued, "2 tbsp" keeps its space)
  const lead = label.match(/^\s*/)?.[0] ?? '';
  const trail = m[0].match(/\s*$/)?.[0] ?? '';
  const rest = label.slice(m[0].length);
  return `${lead}${scaled}${trail}${rest}`;
}

export function formatMinutes(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatClock(totalSecs: number): string {
  const s = Math.max(0, Math.round(totalSecs));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

/** 1,150 -> "1,150" using Indian digit grouping: 123456 -> "1,23,456". */
export function formatINR(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function relativeDay(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
