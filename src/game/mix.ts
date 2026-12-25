/** Seeded variation of crate and gem lanes. Records are never written for mix runs. */
import type { Point, Track } from "./content.ts";
import { RAMP_LENGTH, gapAt } from "./track.ts";

export const LANES = [-5, 0, 5] as const;

export function xorshift32(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x;
  };
}

/** Six digit seed for display. */
export const newSeed = (random: number): number => 100000 + Math.floor(random * 900000);

export function crateAllowed(t: Track, s: number, x: number, gems: Point[], placed: Point[]): boolean {
  if (gapAt(t, s) >= 0) return false;
  for (const [a, b] of t.gaps) {
    const ramp = a - RAMP_LENGTH;
    if (x === 0 && ((s >= ramp - 45 && s <= a) || (s >= b && s <= b + 20))) return false;
  }
  if (gems.some(([gs, gx]) => Math.abs(gs - s) < 4 && Math.abs(gx - x) < 4)) return false;
  // At least one lane must stay open among crates that are close to each other.
  const near = placed.filter(([ps]) => Math.abs(ps - s) < 14).map(([, px]) => px);
  return new Set([...near, x]).size < LANES.length;
}

export function mixTrack(t: Track, seed: number): Track {
  const rnd = xorshift32(seed);
  const lane = () => LANES[rnd() % 3]!;
  // Ground gems move; gems floating over a ravine keep their place.
  const gems: Point[] = t.gems.map(([s, x]) => [s, gapAt(t, s) < 0 ? lane() : x]);
  const crates: Point[] = [];
  for (const [s, x] of t.crates) {
    let chosen: number | null = null;
    for (let i = 0; i < 20 && chosen === null; i++) {
      const c = lane();
      if (crateAllowed(t, s, c, gems, crates)) chosen = c;
    }
    // Verified fallback: first valid lane, otherwise the hand-placed original position.
    crates.push([s, chosen ?? [5, -5, 0].find((c) => crateAllowed(t, s, c, gems, crates)) ?? x]);
  }
  return { ...t, gems, crates };
}
