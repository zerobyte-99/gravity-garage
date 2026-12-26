/** Easy, normal and hard. Gates and road are the same; only how forgiving they are changes. */
import type { Point, Track } from "./content.ts";
import { crateAllowed, LANES } from "./mix.ts";
import { gapAt } from "./track.ts";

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
  const crates: Point[] = [...t.crates];
  const sorted = [...t.crates].sort((a, b) => a[0] - b[0]);
  for (let i = 0; i + 1 < sorted.length; i++) {
    const [a] = sorted[i]!,
      [b] = sorted[i + 1]!;
    const s = Math.round((a + b) / 2);
    // Fifteen metres from every other obstacle, clear of ramps, gears and pads.
    if (b - a < 30 || gapAt(t, s) >= 0 || Math.abs(s - t.secret[0]) < 30) continue;
    if ([...(t.pads ?? []), ...(t.movers ?? [])].some(([o]) => Math.abs(o - s) < 16)) continue;
    const x = [0, 1, 2].map((k) => LANES[(i + k) % 3]!).find((lane) => crateAllowed(t, s, lane, t.gems, crates));
    if (x !== undefined) crates.push([s, x]);
  }
  return { ...t, crates: crates.sort((a, b) => a[0] - b[0]) };
}
