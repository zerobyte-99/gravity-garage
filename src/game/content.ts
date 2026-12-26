/** Single source for part and track data, shared by client, server and tests. */
import partsJson from "../../content/parts.json" with { type: "json" };
import tracksJson from "../../content/tracks.json" with { type: "json" };
import styleJson from "../../content/style.json" with { type: "json" };
import worldsJson from "../../content/worlds.json" with { type: "json" };

export interface Chassis { m: number[]; unlock?: Unlock; id: string; name: string; kg: number; drag: number; width: number }
export interface Wheel { m: number[]; unlock?: Unlock; id: string; name: string; kgEach: number; radius: number; grip: number; snow: number }
export interface Engine { m: number[]; unlock?: Unlock; id: string; name: string; kg: number; newtons: number; maxMs: number }
export interface Booster { m: number[]; unlock?: Unlock; id: string; name: string; kg: number; newtons: number; seconds: number; nozzles: number }
export interface Wing { m: number[]; unlock?: Unlock; id: string; name: string; kg: number; downforce: number }
/** What it takes to open a locked part or look. Counted deeds only include the newer tracks. */
export interface Unlock { finish?: string; gear?: string; mission?: string; gears?: number; missions?: number; golds?: number; flights?: number; planes?: number; challenges?: number }
export interface Look { id: string; name: string; unlock?: Unlock }
export interface HeliBody { id: string; name: string; kg: number; speed: number; handling: number; m: number[]; unlock?: Unlock }
export interface HeliRotor { id: string; name: string; kg: number; speed: number; climb: number; m: number[]; unlock?: Unlock }
export interface PlaneBody { id: string; name: string; kg: number; speed: number; handling: number; m: number[]; unlock?: Unlock }
export interface PlaneWing { id: string; name: string; kg: number; speed: number; climb: number; handling: number; m: number[]; unlock?: Unlock }
export interface Extra { id: string; name: string; kg: number; unlock: string }
export type Weather = "clear" | "snow" | "rain";
/** Each track has its own mission id; `goal` says what it takes. */
export interface Goal { kind: "clean" | "gems" | "boost" | "noreset" | "secret" | "time"; n: number }
export interface World { name: string; art: string; tint: string; particle: string; rim: number }
export type Point = [number, number];
export interface Track {
  id: string; name: string; length: number; gaps: Point[]; gates: number[];
  crates: Point[]; gems: Point[]; secret: Point; sky: string; weather: Weather;
  curve: number[]; medalSeconds: number[]; mission: string; world: string; heliSeconds: number[]; goal: Goal; ice?: Point[];
  /** Speed pads [s, x] and sliding crates [s, sideways reach, seconds per round]. */
  pads?: Point[]; movers?: [number, number, number][];
  /** Side winds [from, to, push in m/s², positive to the right], and plane medal times. */
  winds?: [number, number, number][]; planeSeconds: number[];
  /** Bonus tracks open by deeds on the newer tracks instead of by the chain. */
  unlock?: { kind: "gears" | "missions" | "golds"; n: number };
}

export const PARTS = partsJson as {
  chassis: Chassis[]; wheels: Wheel[]; engines: Engine[]; boosters: Booster[]; wings: Wing[]; extras: Extra[]; heliBodies: HeliBody[]; heliRotors: HeliRotor[]; planeBodies: PlaneBody[]; planeWings: PlaneWing[];
};
export const STYLE = styleJson as { paints: Look[]; decals: Look[]; rims: Look[]; toppers: Look[]; glows: Look[] };
export const TRACKS = tracksJson as unknown as Track[];
export const WORLDS = worldsJson as Record<string, World>;
export const worldOf = (t: Track): World => WORLDS[t.world] ?? WORLDS.moln!;
/** Sideways push of the wind at s, 0 in still air. */
export const windAt = (t: Track, s: number): number => t.winds?.find(([a, b]) => s >= a && s <= b)?.[2] ?? 0;
/** Glassy stretches where only the wheels' snow grip counts. */
export const onIce = (t: Track, s: number): boolean => !!t.ice?.some(([a, b]) => s >= a && s <= b);
export const trackById = (id: string): Track => TRACKS.find((t) => t.id === id) ?? TRACKS[0]!;
