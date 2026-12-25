/** Track geometry shared by physics, renderer and server. s = metres along the road, world z = -s. */
import type { Point, Track } from "./content.ts";

export const HALF_WIDTH = 10.5;
export const RAIL_X = 10.15;
export const RAMP_LENGTH = 24;
export const RAMP_SLOPE = 0.21;
export const RAMP_HEIGHT = RAMP_LENGTH * RAMP_SLOPE;
/** Half-length of the rounded ramp foot; keeps the lip height while removing the sharp kink. */
const RAMP_BLEND = 4;
/** Road before the start line and after the finish. */
export const RUN_IN = 24;
export const RUN_OUT = 60;

export function centerX(t: Track, s: number): number {
  const [a, b, c, d] = t.curve as [number, number, number, number];
  return a * Math.sin(b * s) + c * Math.sin(d * s);
}
export function slopeX(t: Track, s: number): number {
  const [a, b, c, d] = t.curve as [number, number, number, number];
  return a * b * Math.cos(b * s) + c * d * Math.cos(d * s);
}
export function curvature(t: Track, s: number): number {
  const [a, b, c, d] = t.curve as [number, number, number, number];
  return -a * b * b * Math.sin(b * s) - c * d * d * Math.sin(d * s);
}

export function gapAt(t: Track, s: number): number {
  return t.gaps.findIndex(([a, b]) => s > a && s < b);
}

/** Road surface height, or null over a ravine. */
export function roadHeight(t: Track, s: number): number | null {
  for (const [a, b] of t.gaps) {
    if (s > a && s < b) return null;
    const start = a - RAMP_LENGTH;
    if (s >= start - RAMP_BLEND && s <= a) {
      if (s < start + RAMP_BLEND) {
        const u = s - (start - RAMP_BLEND);
        return (RAMP_SLOPE * u * u) / (4 * RAMP_BLEND);
      }
      return (s - start) * RAMP_SLOPE;
    }
  }
  return 0;
}

/** Every crate at a given race time: the fixed ones first, then the sliding ones. */
export function cratesAt(t: Track, seconds: number): Point[] {
  if (!t.movers?.length) return t.crates;
  return [...t.crates, ...t.movers.map(([s, reach, period]): Point => [s, reach * Math.sin((seconds / period) * Math.PI * 2 + s)])];
}

export const SECRET_HALF = 18;
export const SECRET_BULGE = 5.4;
/** +1 or -1: the side of the road the hidden path is on. */
export const secretSide = (t: Track): number => Math.sign(t.secret[1]);
export const gearPosition = (t: Track): Point => [t.secret[0], t.secret[1] + secretSide(t) * 4];

/** Lateral distance from the centre line to the rail on the given side (+1 right, -1 left). */
export function edgeAt(t: Track, s: number, side: number): number {
  const u = (s - (t.secret[0] - SECRET_HALF)) / (2 * SECRET_HALF);
  if (side === secretSide(t) && u > 0 && u < 1) return RAIL_X + SECRET_BULGE * Math.sqrt(Math.sin(Math.PI * u));
  return RAIL_X;
}

/** Sample positions for road meshes: 2 m steps, plus exact gap edges and ramp feet. */
export function samples(t: Track): number[] {
  const out = new Set<number>();
  for (let s = -RUN_IN; s <= t.length + RUN_OUT; s += 2) out.add(s);
  for (const [a, b] of t.gaps) {
    out.add(a);
    out.add(b);
    for (let s = a - RAMP_LENGTH - RAMP_BLEND; s <= a - RAMP_LENGTH + RAMP_BLEND; s += 1) out.add(s);
  }
  return [...out].sort((x, y) => x - y);
}
/** Consecutive sample pairs that have road between them. */
export function segments(t: Track): Point[] {
  const list = samples(t);
  const out: Point[] = [];
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1]!;
    const b = list[i]!;
    if (gapAt(t, (a + b) / 2) < 0) out.push([a, b]);
  }
  return out;
}
