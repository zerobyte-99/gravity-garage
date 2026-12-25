/** Single source for part and track data, shared by client, server and tests. */
import partsJson from "../../content/parts.json" with { type: "json" };
import tracksJson from "../../content/tracks.json" with { type: "json" };

export interface Chassis { id: string; name: string; kg: number; drag: number; width: number }
export interface Wheel { id: string; name: string; kgEach: number; radius: number; grip: number; snow: number }
export interface Engine { id: string; name: string; kg: number; newtons: number; maxMs: number }
export interface Booster { id: string; name: string; kg: number; newtons: number; seconds: number; nozzles: number }
export interface Wing { id: string; name: string; kg: number; downforce: number }
export interface Extra { id: string; name: string; kg: number; unlock: string }
export type Weather = "clear" | "snow" | "rain";
export type Mission = "clean" | "ice" | "power";
export type Point = [number, number];
export interface Track {
  id: string; name: string; length: number; gaps: Point[]; gates: number[];
  crates: Point[]; gems: Point[]; secret: Point; sky: string; weather: Weather;
  curve: number[]; medalSeconds: number[]; mission: Mission;
}

export const PARTS = partsJson as {
  chassis: Chassis[]; wheels: Wheel[]; engines: Engine[]; boosters: Booster[]; wings: Wing[]; extras: Extra[];
};
export const TRACKS = tracksJson as unknown as Track[];
export const trackById = (id: string): Track => TRACKS.find((t) => t.id === id) ?? TRACKS[0]!;
