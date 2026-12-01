/** Uniform random integer in [0, max) using the crypto RNG. */
export function randInt(max: number): number {
  if (max <= 0) return 0;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max; // avoid modulo bias
  let x: number;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % max;
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type NameFormat = 'asis' | 'title' | 'firstlast';

const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|[\s\-'(])(\p{L})/gu, (_, p: string, c: string) => p + c.toUpperCase());

export function formatName(name: string, fmt: NameFormat): string {
  if (fmt === 'asis') return name;
  if (fmt === 'title') return titleCase(name);
  const comma = name.indexOf(',');
  const flipped = comma > 0 ? `${name.slice(comma + 1).trim()} ${name.slice(0, comma).trim()}` : name;
  return titleCase(flipped);
}
