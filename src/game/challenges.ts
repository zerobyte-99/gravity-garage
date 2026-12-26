/** Challenges pay crystals; crystals buy upgrade levels. Nothing is ever taken from the crystal total. */
import challengesJson from "../../content/challenges.json" with { type: "json" };
import { TRACKS } from "./content.ts";
import { LEVELS } from "./level.ts";
import { VEHICLES, bestTimes, flights, medalFor, type Progress, type Tune, type Vehicle } from "./rules.ts";

export interface Challenge { id: string; name: string; text: string; stat: string; n: number; reward: number }
export const CHALLENGES = challengesJson as Challenge[];

export function statOf(p: Progress, stat: string): number {
  if (stat === "finished") return p.finished.length;
  if (stat === "heli" || stat === "plane") return flights(p, stat);
  if (stat === "secrets") return p.secrets.length;
  if (stat === "missions") return p.missions.length;
  if (stat === "total") return p.total;
  if (stat === "trio") return TRACKS.filter((t) => VEHICLES.every((v) => bestTimes(p, t.id, v).length)).length;
  if (stat === "hard") return TRACKS.filter((t) => VEHICLES.some((v) => bestTimes(p, t.id, v).some((b) => b.level === "hard"))).length;
  return TRACKS.filter((t) => VEHICLES.some((v) => bestTimes(p, t.id, v).some((b) => medalFor(b.timeMs, t, v, b.level) === "gold"))).length;
}

export interface Wallet extends Progress { claimed?: string[]; upgrades?: Record<Vehicle, Tune> }
export const UPGRADE_NAMES: Record<Vehicle, [string, string, string]> = {
  car: ["Motortrim", "Däckgrepp", "Boosttank"],
  heli: ["Rotorkraft", "Styrservo", "Boosttank"],
  plane: ["Propellerkraft", "Roder", "Boosttank"],
};
export const UPGRADE_COST = [20, 40, 60] as const;
export const spent = (p: Wallet): number =>
  Object.values(p.upgrades ?? {}).flat().reduce((sum, level) => sum + UPGRADE_COST.slice(0, level).reduce((a, b) => a + b, 0), 0);
export const bonus = (p: Wallet): number => CHALLENGES.filter((c) => p.claimed?.includes(c.id)).reduce((a, c) => a + c.reward, 0);
export const balance = (p: Wallet): number => Math.max(0, p.total + bonus(p) - spent(p));
/** Records newly completed challenges, so each pays once. Returns them. */
export function claim(p: Progress & { claimed: string[] }): Challenge[] {
  const fresh = CHALLENGES.filter((c) => !p.claimed.includes(c.id) && statOf(p, c.stat) >= c.n);
  p.claimed.push(...fresh.map((c) => c.id));
  return fresh;
}
export { LEVELS };
