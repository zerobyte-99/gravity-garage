/** The flight version of a track: rings for gates, crystals in the air and balloons to dodge. */
import type { Point, Track } from "./content.ts";
import { LEVELS, type Level } from "./level.ts";
import { cratesAt, roadHeight } from "./track.ts";

export const FLOOR = 1.3;
export const CEILING = 13.5;
export const SIDE = 9.5;
/** How far from a ring's centre still counts as flying through it. Longer tracks have tighter rings. */
export const ringRadius = (t: Track, level: Level = "normal"): number => +(Math.max(2.4, Math.min(3, 3 - (t.length - 560) / 900)) * LEVELS[level].ring).toFixed(2);

export interface Spot { s: number; x: number; y: number }
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

/** One ring per gate. The last one is the finish and accepts any height. */
export function ringsOf(t: Track): Spot[] {
  let from: Spot = { s: 0, x: 0, y: 4 };
  return t.gates.map((at, i) => {
    if (i === t.gates.length - 1) return { s: at, x: 0, y: 4 };
    // Left and right, high and low take turns, so every ring asks for a new move,
    // but never further than the fastest helicopter can reach over that distance.
    const x = (i % 2 ? -1 : 1) * (4.2 + 2.2 * Math.abs(Math.sin(i * 2.3 + t.length)));
    const y = 7.3 + (Math.floor(i / 2 + t.gaps.length) % 2 ? -1 : 1) * (2.6 + 1.6 * Math.abs(Math.sin(i * 1.7 + t.length * 0.1)));
    const reach = at - from.s;
    from = { s: at, x: +clamp(x, from.x - reach * 0.17, from.x + reach * 0.17).toFixed(2), y: +clamp(y, from.y - reach * 0.12, from.y + reach * 0.12).toFixed(2) };
    return from;
  });
}

/** The easy line through the rings at s. */
export function lineAt(t: Track, s: number): { x: number; y: number } {
  let from: Spot = { s: 0, x: 0, y: 4 };
  for (const ring of ringsOf(t)) {
    if (s <= ring.s) {
      const u = Math.max(0, Math.min(1, (s - from.s) / Math.max(1, ring.s - from.s)));
      return { x: from.x + (ring.x - from.x) * u, y: from.y + (ring.y - from.y) * u };
    }
    from = ring;
  }
  return { x: from.x, y: from.y };
}

/** Height of the ground below, ravines count as the flat level. */
export const groundAt = (t: Track, s: number): number => roadHeight(t, s) ?? 0;
/** The line's height at s, never inside a ramp. */
export const lineHeight = (t: Track, s: number): number => Math.max(lineAt(t, s).y, groundAt(t, s) + FLOOR + 0.6);

export function airGems(t: Track): Spot[] {
  return t.gems.map(([s, x]: Point) => {
    const line = lineAt(t, s);
    return { s, x: clamp(line.x + x * 0.4, -SIDE + 1, SIDE - 1), y: lineHeight(t, s) };
  });
}
/** Balloons sit off the easy line, to one side and a little above or below. */
export function airBalloons(t: Track, seconds: number): Spot[] {
  return cratesAt(t, seconds).map(([s, x]: Point, i) => {
    const line = lineAt(t, s);
    const off = x === 0 ? (i % 2 ? 3.6 : -3.6) : x * 0.85;
    return { s, x: clamp(line.x + off, -SIDE + 1, SIDE - 1), y: clamp(line.y + (i % 3 === 0 ? -2 : i % 3 === 1 ? 0.6 : 2), FLOOR + 0.6, CEILING) };
  });
}
