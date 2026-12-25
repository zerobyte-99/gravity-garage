/** Game rules: builds, meters, unlocks and results. No DOM, no GPU. */
import { PARTS, STYLE, TRACKS, type Look, type Track, type Unlock } from "./content.ts";

export type Mount = "low" | "high";
export type ExtraId = "trim" | "cell" | "shield";
export interface ExtraSlot { id: ExtraId; end: "front" | "rear" }
export type Vehicle = "car" | "heli";
export interface Build {
  vehicle: Vehicle; heliBody: string; heliRotor: string;
  name: string; chassis: string; wheels: string; engine: string; booster: string; wing: string;
  paint: number; mount: Mount; extra: ExtraSlot | null; decal: string; rim: string; topper: string; glow: string;
}
export type Medal = "gold" | "silver" | "bronze" | null;
export interface Result {
  runId: string; trackId: string; build: Build; timeMs: number; penaltyMs: number;
  gems: number; clean: number; medal: Medal; endedAt: number;
}

const names = (list: Look[]) => Object.fromEntries(list.map((x) => [x.id, x.name]));
/** Paint is stored as a position in this list, so only ever add colours at the end. */
export const PAINTS: readonly string[] = STYLE.paints.map((x) => x.id);
export const PAINT_NAMES: readonly string[] = STYLE.paints.map((x) => x.name);
export const DECALS: readonly string[] = STYLE.decals.map((x) => x.id);
export const DECAL_NAMES = names(STYLE.decals);
export const RIMS: readonly string[] = STYLE.rims.map((x) => x.id);
export const RIM_NAMES = names(STYLE.rims);
export const TOPPERS: readonly string[] = STYLE.toppers.map((x) => x.id);
export const TOPPER_NAMES = names(STYLE.toppers);
export const GLOWS: readonly string[] = STYLE.glows.map((x) => x.id);
export const GLOW_NAMES = names(STYLE.glows);
export const BOOST_HEIGHT: Record<Mount, number> = { low: 0.1, high: 0.48 };

export const PARTS_NAMES: Record<string, string> = Object.fromEntries(PARTS.extras.map((x) => [x.id, x.name]));

export const GROUPS = ["chassis", "wheels", "engine", "booster", "wing"] as const;
export const HELI_GROUPS = ["heliBody", "heliRotor", "booster"] as const;
export type Group = (typeof GROUPS)[number] | (typeof HELI_GROUPS)[number];
export const groupsOf = (b: Build): readonly Group[] => (b.vehicle === "heli" ? HELI_GROUPS : GROUPS);
export const OPTIONS = {
  chassis: PARTS.chassis, wheels: PARTS.wheels, engine: PARTS.engines,
  booster: PARTS.boosters, wing: PARTS.wings,
  heliBody: PARTS.heliBodies, heliRotor: PARTS.heliRotors,
};

export const defaultBuild = (name = "Volt 07"): Build => ({
  vehicle: "car", heliBody: "kolibri", heliRotor: "duo",
  name, chassis: "sprint", wheels: "terrain", engine: "v6", booster: "twin", wing: "sport",
  paint: 0, mount: "low", extra: null, decal: "07", rim: "std", topper: "none", glow: "none",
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

export const heliPartsOf = (b: Build) => ({
  body: pick(PARTS.heliBodies, b.heliBody),
  rotor: pick(PARTS.heliRotors, b.heliRotor),
  booster: pick(PARTS.boosters, b.booster),
});

export function massOf(b: Build): number {
  if (b.vehicle === "heli") {
    const h = heliPartsOf(b);
    return h.body.kg + h.rotor.kg + h.booster.kg;
  }
  const p = partsOf(b);
  return p.chassis.kg + 4 * p.wheel.kgEach + p.engine.kg + p.booster.kg + p.wing.kg + (p.extra?.kg ?? 0);
}

/** Boost duration in seconds, including the reserve cell (+35 %). */
export const boostSeconds = (b: Build): number =>
  partsOf(b).booster.seconds * (b.extra?.id === "cell" && b.vehicle !== "heli" ? 1.35 : 1);

/** Three comparison meters (speed, grip, boost) on a 1-10 scale, 7 for the start car. */
export function meters(b: Build): [number, number, number] {
  const chosen = groupsOf(b).map((g) => OPTIONS[g].find((p) => p.id === b[g]) ?? OPTIONS[g][0]!);
  return [0, 1, 2].map((k) => Math.max(1, Math.min(10, chosen.reduce((sum, p) => sum + p.m[k]!, 7)))) as [number, number, number];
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
    vehicle: r.vehicle === "heli" ? "heli" : "car",
    heliBody: id(r.heliBody, PARTS.heliBodies, d.heliBody),
    heliRotor: id(r.heliRotor, PARTS.heliRotors, d.heliRotor),
    name: typeof r.name === "string" && r.name.trim() ? r.name.slice(0, 18) : d.name,
    chassis: id(r.chassis, PARTS.chassis, d.chassis),
    wheels: id(r.wheels, PARTS.wheels, d.wheels),
    engine: id(r.engine, PARTS.engines, d.engine),
    booster: id(r.booster, PARTS.boosters, d.booster),
    wing: id(r.wing, PARTS.wings, d.wing),
    paint: Number.isInteger(r.paint) && (r.paint as number) >= 0 && (r.paint as number) < PAINTS.length ? (r.paint as number) : 0,
    mount: r.mount === "high" ? "high" : "low",
    extra:
      x && PARTS.extras.some((e) => e.id === x.id) && (x.end === "front" || x.end === "rear")
        ? { id: x.id as ExtraId, end: x.end }
        : null,
    decal: DECALS.includes(r.decal as never) ? (r.decal as string) : d.decal,
    rim: RIMS.includes(r.rim as never) ? (r.rim as string) : d.rim,
    topper: TOPPERS.includes(r.topper as string) ? (r.topper as string) : d.topper,
    glow: GLOWS.includes(r.glow as string) ? (r.glow as string) : d.glow,
  };
}

export interface Progress {
  total: number; finished: string[]; secrets: string[]; missions: string[];
  best?: Record<string, { timeMs: number }[]>;
}
/** Helicopter times are kept apart from car times. */
export const recordKey = (trackId: string, vehicle: Vehicle): string => (vehicle === "heli" ? "heli:" + trackId : trackId);
export const flights = (p: Progress): number => TRACKS.filter((t) => p.best?.[recordKey(t.id, "heli")]?.length).length;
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

export function isOpen(p: Progress, unlock: Unlock | undefined): boolean {
  if (!unlock) return true;
  if (unlock.finish) return p.finished.includes(unlock.finish);
  if (unlock.gear) return p.secrets.includes(unlock.gear);
  if (unlock.mission) return p.missions.includes(unlock.mission);
  if (unlock.flights) return flights(p) >= unlock.flights;
  return (["gears", "missions", "golds"] as const).every((k) => unlock[k] === undefined || deeds(p, k) >= unlock[k]!);
}
/** Short Swedish instruction for opening something locked. */
export function unlockHint(unlock: Unlock): string {
  const track = (id: string) => TRACKS.find((t) => t.id === id)?.name ?? id;
  if (unlock.finish) return `Gå i mål på ${track(unlock.finish)}`;
  if (unlock.gear) return `Hitta kugghjulet på ${track(unlock.gear)}`;
  if (unlock.mission) return `Klara uppdraget på ${track(TRACKS.find((t) => t.mission === unlock.mission)?.id ?? "")}`;
  if (unlock.gears) return `Hitta ${unlock.gears} kugghjul på nya banor`;
  if (unlock.missions) return `Klara ${unlock.missions} uppdrag på nya banor`;
  if (unlock.flights) return `Flyg i mål på ${unlock.flights === 1 ? "en bana" : unlock.flights + " banor"} med helikoptern`;
  return `Ta ${unlock.golds} guld på nya banor`;
}
/** Locked parts and looks that this progress has opened, by display name. */
function openItems(p: Progress): string[] {
  const groups: [string, { name: string; unlock?: Unlock }[]][] = [
    ["Chassi", PARTS.chassis], ["Hjul", PARTS.wheels], ["Motor", PARTS.engines], ["Raket", PARTS.boosters], ["Vinge", PARTS.wings],
    ["Helikopter", PARTS.heliBodies], ["Rotor", PARTS.heliRotors], ["Färg", STYLE.paints], ["Dekal", STYLE.decals], ["Fälg", STYLE.rims], ["Takprydnad", STYLE.toppers], ["Underljus", STYLE.glows],
  ];
  return groups.flatMap(([label, list]) => list.filter((x) => x.unlock && isOpen(p, x.unlock)).map((x) => `${label}: ${x.name}`));
}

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
  const open = (list: Look[]) => list.filter((x) => isOpen(p, x.unlock)).map((x) => x.id);
  return { extras, tracks, rims: open(STYLE.rims), decals: open(STYLE.decals), items: openItems(p) };
}

export function medalFor(timeMs: number, track: Track, vehicle: Vehicle = "car"): Medal {
  const [g, s, b] = (vehicle === "heli" ? track.heliSeconds : track.medalSeconds) as [number, number, number];
  return timeMs <= g * 1000 ? "gold" : timeMs <= s * 1000 ? "silver" : timeMs <= b * 1000 ? "bronze" : null;
}

export const formatTime = (ms: number): string => (ms / 1000).toFixed(2).replace(".", ",") + " s";
export const formatDelta = (ms: number): string => (ms <= 0 ? "−" : "+") + formatTime(Math.abs(ms));
