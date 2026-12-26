/** Local profile: validation, migration, rewards and records. One JSON value per origin. */
import { TRACKS, trackById } from "./content.ts";
import { PAINTS, VEHICLES, asTune, defaultBuild, medalFor, recordKey, sanitizeBuild, unlocks, type Build, type Medal, type Result, type Tune, type Vehicle } from "./rules.ts";
import { CHALLENGES, claim, type Challenge } from "./challenges.ts";
import { LEVEL_IDS, asLevel, type Level } from "./level.ts";

export const PROFILE_KEY = "gg.profile.v1";
export const DEMO_KEY = "gg-demo-2";

export interface Profile {
  version: 1;
  active: 0 | 1 | 2;
  slots: [Build, Build | null, Build | null];
  total: number;
  finished: string[];
  secrets: string[];
  missions: string[];
  best: Record<string, Result[]>;
  last: Record<string, Result>;
  lastAwarded: string | null;
  sound: boolean;
  reducedMotion: boolean;
  level: Level;
  upgrades: Record<Vehicle, Tune>;
  /** Challenges already paid out. */
  claimed: string[];
  /** Best time from the old prototype, kept apart from real records. */
  prototypeMs: number | null;
}
export interface Store { getItem(key: string): string | null; setItem(key: string, value: string): void }

export const newProfile = (): Profile => ({
  version: 1, active: 0, slots: [defaultBuild(), null, null], total: 0, finished: [], secrets: [],
  missions: [], best: {}, last: {}, lastAwarded: null, sound: false, reducedMotion: false, prototypeMs: null,
  level: "normal", upgrades: { car: [0, 0, 0], heli: [0, 0, 0], plane: [0, 0, 0] }, claimed: [],
});

const count = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : 0);
const ids = (v: unknown, allowed: string[]) =>
  Array.isArray(v) ? allowed.filter((id) => v.includes(id)) : [];
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function result(raw: unknown, trackId: string, level: Level): Result | null {
  const r = obj(raw);
  if (typeof r.runId !== "string" || !count(r.timeMs)) return null;
  return {
    runId: r.runId, trackId, build: sanitizeBuild(r.build), timeMs: count(r.timeMs), penaltyMs: count(r.penaltyMs),
    gems: count(r.gems), clean: count(r.clean), medal: medalFor(count(r.timeMs), trackById(trackId), sanitizeBuild(r.build).vehicle, level), endedAt: count(r.endedAt), level,
  };
}
export const rankResults = (a: Result, b: Result) => a.timeMs - b.timeMs || b.gems - a.gems || a.endedAt - b.endedAt;

/** Every damaged field falls back to a safe value on its own. */
export function sanitizeProfile(raw: unknown): Profile {
  const r = obj(raw);
  const base = newProfile();
  if (r.version !== 1) return base;
  const slots = Array.isArray(r.slots) ? r.slots : [];
  base.slots = [
    sanitizeBuild(slots[0]),
    slots[1] ? sanitizeBuild(slots[1], "Bygge 2") : null,
    slots[2] ? sanitizeBuild(slots[2], "Bygge 3") : null,
  ];
  base.active = (r.active === 1 || r.active === 2) && base.slots[r.active] ? r.active : 0;
  const tracks = TRACKS.map((t) => t.id);
  base.total = count(r.total);
  base.finished = ids(r.finished, tracks);
  base.secrets = ids(r.secrets, tracks);
  base.missions = ids(r.missions, TRACKS.map((t) => t.mission));
  for (const id of tracks)
    for (const vehicle of VEHICLES)
      for (const level of LEVEL_IDS) {
        const key = recordKey(id, vehicle, level);
        const list = obj(r.best)[key];
        if (Array.isArray(list)) base.best[key] = list.map((x) => result(x, id, level)).filter((x): x is Result => !!x).sort(rankResults).slice(0, 5);
        const last = result(obj(r.last)[key], id, level);
        if (last) base.last[key] = last;
      }
  base.level = asLevel(r.level);
  for (const vehicle of VEHICLES) base.upgrades[vehicle] = asTune(obj(r.upgrades)[vehicle]);
  base.claimed = ids(r.claimed, CHALLENGES.map((c) => c.id));
  // Progress from earlier versions completes its challenges right away.
  claim(base);
  base.lastAwarded = typeof r.lastAwarded === "string" ? r.lastAwarded : null;
  base.sound = r.sound === true;
  base.reducedMotion = r.reducedMotion === true;
  base.prototypeMs = count(r.prototypeMs) || null;
  return base;
}

/** One-time import of the prototype demo data. */
export function migrateDemo(raw: unknown): Profile | null {
  const d = obj(raw);
  const setup = d.setup;
  if (!Array.isArray(setup) || setup.length !== 5 || !setup.every((n) => n === 0 || n === 1 || n === 2)) return null;
  const color = d.color;
  if (typeof color !== "number" || !PAINTS[color]) return null;
  const profile = newProfile();
  const [c, w, e, b, v] = setup as number[];
  profile.slots[0] = {
    ...defaultBuild(),
    chassis: ["sprint", "titan", "pil"][c!]!, wheels: ["terrain", "monster", "slick"][w!]!,
    engine: ["v6", "v8", "ev"][e!]!, booster: ["twin", "giant", "triple"][b!]!,
    wing: ["sport", "maxi", "none"][v!]!, paint: color,
  };
  profile.total = count(d.total);
  profile.prototypeMs = typeof d.best === "number" && d.best > 0 ? Math.round(d.best * 1000) : null;
  return profile;
}

/** Storage wrapper: falls back to memory when the browser refuses to store. */
export function profileStore(store: Store | null) {
  let memory: Profile | null = null;
  let persistent = !!store;
  const read = (): Profile => {
    if (!persistent) return (memory ??= newProfile());
    try {
      const text = store!.getItem(PROFILE_KEY);
      if (text) {
        try {
          return sanitizeProfile(JSON.parse(text));
        } catch {
          return newProfile();
        }
      }
      const demo = store!.getItem(DEMO_KEY);
      let migrated: Profile | null = null;
      try {
        migrated = demo ? migrateDemo(JSON.parse(demo)) : null;
      } catch {
        migrated = null;
      }
      const profile = migrated ?? newProfile();
      store!.setItem(PROFILE_KEY, JSON.stringify(profile));
      return profile;
    } catch {
      persistent = false;
      return (memory ??= newProfile());
    }
  };
  return {
    read,
    /** Reads the current value first so another tab's progress is never overwritten. */
    update(change: (p: Profile) => void): Profile {
      const profile = read();
      change(profile);
      memory = profile;
      if (persistent) {
        try {
          store!.setItem(PROFILE_KEY, JSON.stringify(profile));
        } catch {
          persistent = false;
        }
      }
      return profile;
    },
    get memoryOnly() {
      return !persistent;
    },
  };
}

export interface RunOutcome {
  runId: string; trackId: string; build: Build; timeMs: number; penaltyMs: number; gems: number;
  clean: number; secret: boolean; railTouched: boolean; boostUsed: number; endedAt: number; level?: Level;
}
export interface Reward {
  medal: Medal; previousBestMs: number | null; previousLastMs: number | null; record: boolean;
  missionDone: boolean; unlocked: { extras: string[]; tracks: string[]; rims: string[]; decals: string[]; items: string[] };
  secretNew: boolean; challenges: Challenge[];
}

export function missionMet(o: RunOutcome): boolean {
  const { kind, n } = trackById(o.trackId).goal;
  if (kind === "clean") return o.clean >= n;
  if (kind === "gems") return o.gems >= n && !o.railTouched;
  if (kind === "boost") return o.boostUsed <= n + 1e-9;
  if (kind === "noreset") return o.penaltyMs === 0;
  if (kind === "secret") return o.secret;
  return o.timeMs <= n * 1000;
}

/** Applies a finished solo standard run exactly once. Returns null for a repeated run id. */
export function awardRun(p: Profile, o: RunOutcome): Reward | null {
  if (p.lastAwarded === o.runId) return null;
  const track = trackById(o.trackId);
  const before = unlocks(p);
  // In the air only times, medals and crystals count: tracks, gears and missions are the car's.
  const air = o.build.vehicle !== "car";
  const level = o.level ?? "normal";
  const key = recordKey(track.id, o.build.vehicle, level);
  const previous = p.best[key]?.[0]?.timeMs ?? null;
  const previousLast = p.last[key]?.timeMs ?? null;
  const entry: Result = {
    runId: o.runId, trackId: track.id, build: { ...o.build }, timeMs: o.timeMs, penaltyMs: o.penaltyMs,
    gems: o.gems, clean: o.clean, medal: medalFor(o.timeMs, track, o.build.vehicle, level), endedAt: o.endedAt, level,
  };
  p.lastAwarded = o.runId;
  p.total += o.gems;
  if (!air && !p.finished.includes(track.id)) p.finished.push(track.id);
  const secretNew = !air && o.secret && !p.secrets.includes(track.id);
  if (secretNew) p.secrets.push(track.id);
  const met = !air && missionMet(o);
  const missionDone = met && !p.missions.includes(track.mission);
  if (missionDone) p.missions.push(track.mission);
  p.best[key] = [...(p.best[key] ?? []), entry].sort(rankResults).slice(0, 5);
  p.last[key] = entry;
  const challenges = claim(p);
  const after = unlocks(p);
  const fresh = <K extends "extras" | "tracks" | "rims" | "decals" | "items">(k: K) =>
    (after[k] as string[]).filter((x) => !(before[k] as string[]).includes(x));
  return {
    medal: entry.medal, previousBestMs: previous, previousLastMs: previousLast,
    record: previous === null || o.timeMs < previous, missionDone, secretNew, challenges,
    unlocked: { extras: fresh("extras"), tracks: fresh("tracks"), rims: fresh("rims"), decals: fresh("decals"), items: fresh("items") },
  };
}
