export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randInt = (a: number, b: number) => Math.floor(rand(a, b + 1));
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p: number) => Math.random() < p;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function weightedPick<T>(items: T[], w: (t: T) => number): T | undefined {
  const ws = items.map((i) => Math.max(0, w(i)));
  const tot = ws.reduce((s, x) => s + x, 0);
  if (tot <= 0) return undefined;
  let r = Math.random() * tot;
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** Capitalize the first letter, skipping leading markup like * ♪ « */
export function cap(s: string): string {
  const m = s.match(/[a-zA-ZàèéìòùÀÈÉÌÒÙ]/);
  if (!m || m.index === undefined) return s;
  return s.slice(0, m.index) + s.charAt(m.index).toUpperCase() + s.slice(m.index + 1);
}
