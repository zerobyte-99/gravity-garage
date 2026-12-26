/** Easy, normal and hard. Gates and road are the same; only how forgiving they are changes. */
import type { Point, Track } from "./content.ts";
import { crateAllowed, LANES } from "./mix.ts";
import { RAMP_LENGTH } from "./track.ts";

export type Level = "easy" | "normal" | "hard";
export const LEVEL_IDS: readonly Level[] = ["easy", "normal", "hard"];
export const asLevel = (v: unknown): Level => (v === "easy" || v === "hard" ? v : "normal");
export interface Rules {
  name: string; text: string;
  /** Added to the time for every reset. */
  penalty: number;
  /** Multipliers: boost refill, flight ring size, medal times. */
  refill: number; ring: number; medal: number;
  /** Share of speed kept after hitting a crate or balloon. */
  keep: number; airKeep: number;
  /** Steering help that keeps the car away from the rails. */
  assist: boolean;
}
export const LEVELS: Record<Level, Rules> = {
  easy: { name: "Lätt", text: "Styrhjälp, färre hinder, större ringar och snällare medaljtider.", penalty: 1000, refill: 1.8, ring: 1.35, medal: 1.15, keep: 0.82, airKeep: 0.8, assist: true },
  normal: { name: "Normal", text: "Spelet som vanligt.", penalty: 2000, refill: 1, ring: 1, medal: 1, keep: 0.65, airKeep: 0.6, assist: false },
  hard: { name: "Svår", text: "Fler hinder, mindre ringar, långsammare tankning och 3 s straff.", penalty: 3000, refill: 0.6, ring: 0.88, medal: 1, keep: 0.55, airKeep: 0.5, assist: false },
};

/** The track as it is driven on this level: easy drops every other obstacle, hard adds some. */
export function levelTrack(t: Track, level: Level): Track {
  if (level === "normal") return t;
  if (level === "easy") return { ...t, crates: t.crates.filter((_, i) => i % 2 === 0), movers: t.movers?.filter((_, i) => i % 2 === 0) };
  // Every clear spot: away from ramps and landings, other obstacles, pads and the gear.
  const spots: number[] = [];
  for (let s = 55; s < t.length - 25; s += 3) {
    if (t.gaps.some(([a, b]) => s > a - RAMP_LENGTH - 12 && s <= b + 30) || Math.abs(s - t.secret[0]) < 30) continue;
    // Closer than the hand-placed ones is fine: crateAllowed always leaves a lane open.
    if (t.crates.some(([o]) => Math.abs(o - s) < 9) || t.pads?.some(([o]) => Math.abs(o - s) < 8) || t.movers?.some(([o]) => Math.abs(o - s) < 14)) continue;
    spots.push(s);
  }
  // About a third more crates, spread over the whole track.
  const wanted = Math.ceil(t.crates.length / 3);
  const crates: Point[] = [...t.crates];
  for (let k = 0; k < wanted * 2 && crates.length < t.crates.length + wanted; k++) {
    const s = spots[Math.floor((((k * 2 + 1) % (wanted * 2)) / (wanted * 2)) * spots.length)];
    if (s === undefined || crates.some(([o]) => Math.abs(o - s) < 9)) continue;
    const x = [0, 1, 2].map((i) => LANES[(k + i) % 3]!).find((lane) => crateAllowed(t, s, lane, t.gems, crates));
    if (x !== undefined) crates.push([s, x]);
  }
  return { ...t, crates: crates.sort((a, b) => a[0] - b[0]) };
}
