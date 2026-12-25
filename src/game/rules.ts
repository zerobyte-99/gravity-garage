/** Game rules: builds, meters, unlocks and results. No DOM, no GPU. */
import { PARTS, TRACKS, type Track } from "./content.ts";

export type Mount = "low" | "high";
export type ExtraId = "trim" | "cell" | "shield";
export interface ExtraSlot { id: ExtraId; end: "front" | "rear" }
export interface Build {
  name: string; chassis: string; wheels: string; engine: string; booster: string; wing: string;
  paint: number; mount: Mount; extra: ExtraSlot | null; decal: string; rim: string;
}
export type Medal = "gold" | "silver" | "bronze" | null;
export interface Result {
  runId: string; trackId: string; build: Build; timeMs: number; penaltyMs: number;
  gems: number; clean: number; medal: Medal; endedAt: number;
}

export const PAINTS = ["#ff6909", "#ccff22", "#08dcfb", "#9957fc", "#f2f6ff"] as const;
export const PAINT_NAMES = ["Orange", "Lime", "Isblå", "Violett", "Vit"] as const;
export const DECALS = ["07", "volt", "wing", "snow", "bolt"] as const;
export const DECAL_NAMES: Record<string, string> = {
  "07": "Nummer 07", volt: "Volt", wing: "Molnvinge", snow: "Snökristall", bolt: "Delad blixt",
};
export const RIMS = ["std", "#FFB52E", "#B5F8FF", "#EA72FF"] as const;
export const RIM_NAMES: Record<string, string> = {
  std: "Original", "#FFB52E": "Guld", "#B5F8FF": "Frost", "#EA72FF": "Plasma",
};
export const BOOST_HEIGHT: Record<Mount, number> = { low: 0.1, high: 0.48 };

export const PARTS_NAMES: Record<string, string> = Object.fromEntries(PARTS.extras.map((x) => [x.id, x.name]));

export const GROUPS = ["chassis", "wheels", "engine", "booster", "wing"] as const;
export type Group = (typeof GROUPS)[number];
export const OPTIONS = {
  chassis: PARTS.chassis, wheels: PARTS.wheels, engine: PARTS.engines,
  booster: PARTS.boosters, wing: PARTS.wings,
};

export const defaultBuild = (name = "Volt 07"): Build => ({
  name, chassis: "sprint", wheels: "terrain", engine: "v6", booster: "twin", wing: "sport",
  paint: 0, mount: "low", extra: null, decal: "07", rim: "std",
});

const pick = <T extends { id: string }>(list: T[], id: string): T => list.find((p) => p.id === id) ?? list[0]!;

export function partsOf(b: Build) {
  return {
    chassis: pick(PARTS.chassis, b.chassis),
    wheel: pick(PARTS.wheels, b.wheels),
    engine: pick(PARTS.engines, b.engine),
    booster: pick(PARTS.boosters, b.booster),
    wing: pick(PARTS.wings, b.wing),
    extra: b.extra ? pick(PARTS.extras, b.extra.id) : null,
  };
}

export function massOf(b: Build): number {
  const p = partsOf(b);
  return p.chassis.kg + 4 * p.wheel.kgEach + p.engine.kg + p.booster.kg + p.wing.kg + (p.extra?.kg ?? 0);
}

/** Boost duration in seconds, including the reserve cell (+35 %). */
export const boostSeconds = (b: Build): number =>
  partsOf(b).booster.seconds * (b.extra?.id === "cell" ? 1.35 : 1);

/** Three comparison meters (speed, grip, boost) on a 1-10 scale, 7 for the start car. */
export function meters(b: Build): [number, number, number] {
  const i = (g: Group) => Math.max(0, OPTIONS[g].findIndex((p) => p.id === b[g]));
  const [c, w, e, r, v] = [i("chassis"), i("wheels"), i("engine"), i("booster"), i("wing")];
  const t = (row: number[], n: number) => row[n]!;
  const clamp = (n: number) => Math.max(1, Math.min(10, n));
  return [
    clamp(7 + t([0, -1, 1], c) + t([0, -1, 1], w) + t([0, 1, 0], e) + t([0, -1, 1], v)),
    clamp(7 + t([0, 1, -1], c) + t([0, 2, -1], w) + t([0, 1, -1], v)),
    clamp(7 + t([0, -1, 0], c) + t([0, 0, 1], e) + t([0, 2, -1], r)),
  ];
}

/** Keeps only known ids so stored or remote builds can never break the game. */
export function sanitizeBuild(raw: unknown, fallbackName = "Volt 07"): Build {
  const d = defaultBuild(fallbackName);
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, unknown>;
  const id = (v: unknown, list: { id: string }[], f: string) =>
    typeof v === "string" && list.some((p) => p.id === v) ? v : f;
  const x = r.extra as Record<string, unknown> | null | undefined;
  return {
    name: typeof r.name === "string" && r.name.trim() ? r.name.slice(0, 18) : d.name,
    chassis: id(r.chassis, PARTS.chassis, d.chassis),
    wheels: id(r.wheels, PARTS.wheels, d.wheels),
    engine: id(r.engine, PARTS.engines, d.engine),
    booster: id(r.booster, PARTS.boosters, d.booster),
    wing: id(r.wing, PARTS.wings, d.wing),
    paint: Number.isInteger(r.paint) && (r.paint as number) >= 0 && (r.paint as number) <= 4 ? (r.paint as number) : 0,
    mount: r.mount === "high" ? "high" : "low",
    extra:
      x && PARTS.extras.some((e) => e.id === x.id) && (x.end === "front" || x.end === "rear")
        ? { id: x.id as ExtraId, end: x.end }
        : null,
    decal: DECALS.includes(r.decal as never) ? (r.decal as string) : d.decal,
    rim: RIMS.includes(r.rim as never) ? (r.rim as string) : d.rim,
  };
}

export interface Progress {
  total: number; finished: string[]; secrets: string[]; missions: string[];
  best?: Record<string, { timeMs: number }[]>;
}
/** The three first tracks; bonus tracks only count what was done after them. */
const FIRST = ["moln", "is", "natt"];
export function deeds(p: Progress, kind: "gears" | "missions" | "golds"): number {
  return TRACKS.filter((t) => !FIRST.includes(t.id)).filter((t) => {
    if (kind === "gears") return p.secrets.includes(t.id);
    if (kind === "missions") return p.missions.includes(t.mission);
    const best = p.best?.[t.id]?.[0];
    return !!best && medalFor(best.timeMs, t) === "gold";
  }).length;
}
const DEED_TEXT = { gears: "Hitta kugghjulet", missions: "Klara uppdraget", golds: "Ta guld" };
/** What still has to be done before a locked track opens. */
export function lockText(p: Progress, t: Track): string {
  if (t.unlock) return `${DEED_TEXT[t.unlock.kind]} på ${t.unlock.n} nya banor (${deeds(p, t.unlock.kind)}/${t.unlock.n})`;
  const chain = TRACKS.filter((x) => !x.unlock);
  return "Gå i mål på " + (chain[chain.findIndex((x) => x.id === t.id) - 1]?.name ?? "banan före");
}
export function missionText(t: Track): string {
  const { kind, n } = t.goal;
  if (kind === "clean") return `Gör ${n === 3 ? "tre" : n} rena landningar i ett lopp`;
  if (kind === "gems") return `Samla minst ${n} kristaller utan att nudda räcket`;
  if (kind === "boost") return `Gå i mål med högst ${n.toFixed(1).replace(".", ",")} s boost`;
  if (kind === "noreset") return "Gå i mål utan en enda återställning";
  if (kind === "secret") return "Hitta kugghjulet och gå i mål";
  return `Gå i mål på ${n} s`;
}
export const EXTRA_HINTS: Record<ExtraId, string> = {
  trim: "Gå i mål på Molnpasset", cell: "Samla 24 kristaller", shield: "Gå i mål på Isklyftan",
};

export function unlocks(p: Progress) {
  const extras: ExtraId[] = [];
  if (p.finished.includes("moln")) extras.push("trim");
  if (p.total >= 24) extras.push("cell");
  if (p.finished.includes("is")) extras.push("shield");
  const chain = TRACKS.filter((t) => !t.unlock);
  const tracks = TRACKS.filter((t) => {
    if (t.unlock) return deeds(p, t.unlock.kind) >= t.unlock.n;
    const i = chain.indexOf(t);
    return i === 0 || p.finished.includes(chain[i - 1]!.id);
  }).map((t) => t.id);
  const rims = ["std"];
  if (p.missions.includes("clean")) rims.push("#FFB52E");
  if (p.missions.includes("ice")) rims.push("#B5F8FF");
  if (p.missions.includes("power")) rims.push("#EA72FF");
  const decals = ["07", "volt"];
  if (p.secrets.includes("moln")) decals.push("wing");
  if (p.secrets.includes("is")) decals.push("snow");
  if (p.secrets.includes("natt")) decals.push("bolt");
  return { extras, tracks, rims, decals };
}

export function medalFor(timeMs: number, track: Track): Medal {
  const [g, s, b] = track.medalSeconds as [number, number, number];
  return timeMs <= g * 1000 ? "gold" : timeMs <= s * 1000 ? "silver" : timeMs <= b * 1000 ? "bronze" : null;
}

export const formatTime = (ms: number): string => (ms / 1000).toFixed(2).replace(".", ",") + " s";
export const formatDelta = (ms: number): string => (ms <= 0 ? "−" : "+") + formatTime(Math.abs(ms));
