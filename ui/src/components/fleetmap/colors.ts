// Categorical palette keyed by order id. Both legs of an assignment (empty
// + loaded) share the same colour so the order's full journey reads as one
// chain — distinguished by stroke style (dotted vs solid) rather than hue.
// Hashing on the id (instead of indexing into the orders array) keeps the
// colour stable across renders, refetches, and pages.

const PALETTE: readonly string[] = [
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#14b8a6', // teal
  '#ef4444', // red
  '#10b981', // emerald
  '#3b82f6', // blue
  '#ec4899', // pink
  '#f97316', // orange
  '#06b6d4', // cyan
  '#a855f7', // purple
  '#84cc16', // lime
  '#0ea5e9', // sky
];

const hashString = (s: string): number => {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
};

export const colorForOrder = (orderId: string): string =>
  PALETTE[hashString(orderId) % PALETTE.length];

export const DEFAULT_COLORS = {
  truck: '#16a34a',
  pickup: '#2563eb',
  destination: '#dc2626',
  unassigned: '#94a3b8',
  fadedRoute: '#cbd5e1',
} as const;
