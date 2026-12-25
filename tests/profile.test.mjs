import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_KEY, PROFILE_KEY, awardRun, newProfile, profileStore, sanitizeProfile } from "../src/game/profile.ts";
import { TRACKS } from "../src/game/content.ts";
import { defaultBuild, massOf, medalFor, meters, unlocks } from "../src/game/rules.ts";

const memory = (init = {}) => {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
let n = 0;
const outcome = (patch = {}) => ({ runId: "r" + ++n, trackId: "moln", build: defaultBuild(), timeMs: 20000, penaltyMs: 0, gems: 9, clean: 1, secret: false, railTouched: false, boostUsed: 3, endedAt: n, ...patch });

test("B1 standardbilen: 743 kg och tre mätare på 7", () => {
  assert.equal(massOf(defaultBuild()), 743);
  assert.deepEqual(meters(defaultBuild()), [7, 7, 7]);
  assert.deepEqual(meters({ ...defaultBuild(), chassis: "titan", wheels: "monster", engine: "v8", booster: "giant", wing: "maxi" }), [5, 10, 8]);
});

test("K6 medaljgränser med ±1 ms", () => {
  const [g, s, b] = TRACKS[0].medalSeconds.map((x) => x * 1000);
  const m = (t) => medalFor(t, TRACKS[0]);
  assert.deepEqual([m(g - 1), m(g), m(g + 1)], ["gold", "gold", "silver"]);
  assert.deepEqual([m(s), m(s + 1)], ["silver", "bronze"]);
  assert.deepEqual([m(b), m(b + 1)], ["bronze", null]);
});

test("K6 en belöning per lopp, fem rekord i ordning och delta mot tidigare", () => {
  const p = newProfile();
  const first = outcome();
  assert.equal(awardRun(p, first).previousBestMs, null);
  assert.equal(awardRun(p, first), null);
  assert.equal(p.total, 9);
  for (const t of [25000, 19000, 30000, 18000, 22000, 17000]) awardRun(p, outcome({ timeMs: t }));
  assert.deepEqual(p.best.moln.map((r) => r.timeMs), [17000, 18000, 19000, 20000, 22000]);
  const tie = awardRun(p, outcome({ timeMs: 17000, gems: 17 }));
  assert.equal(tie.previousBestMs, 17000);
  assert.equal(p.best.moln[0].gems, 17);
  assert.equal(p.last.moln.timeMs, 17000);
});

test("K7 upplåsningar vid rätt händelse, 23 mot 24 kristaller, utan dubbletter", () => {
  const p = newProfile();
  assert.deepEqual(unlocks(p).tracks, ["moln"]);
  let r = awardRun(p, outcome({ gems: 17 }));
  assert.deepEqual(r.unlocked, { extras: ["trim"], tracks: ["is"], rims: [], decals: [], items: [] });
  r = awardRun(p, outcome({ gems: 6 }));
  assert.deepEqual(r.unlocked.extras, []);
  assert.equal(p.total, 23);
  r = awardRun(p, outcome({ gems: 1 }));
  assert.deepEqual(r.unlocked.extras, ["cell"]);
  r = awardRun(p, outcome({ clean: 3, secret: true }));
  assert.deepEqual(r.unlocked.rims, ["#FFB52E"]);
  assert.deepEqual(r.unlocked.decals, ["wing"]);
  assert.equal(r.missionDone && r.secretNew, true);
  r = awardRun(p, outcome({ clean: 3, secret: true }));
  assert.equal(r.missionDone || r.secretNew, false);
  r = awardRun(p, outcome({ trackId: "is", gems: 10, railTouched: true }));
  assert.equal(r.missionDone, false);
  assert.deepEqual([r.unlocked.extras, r.unlocked.tracks], [["shield"], ["natt"]]);
  assert.deepEqual(awardRun(p, outcome({ trackId: "is", gems: 10, secret: true })).unlocked.rims, ["#B5F8FF"]);
  assert.equal(awardRun(p, outcome({ trackId: "natt", boostUsed: 2.02 })).missionDone, false);
  r = awardRun(p, outcome({ trackId: "natt", boostUsed: 2, secret: true }));
  assert.deepEqual([r.unlocked.rims, r.unlocked.decals], [["#EA72FF"], ["bolt"]]);
});

test("K9 skadad profil ger säkra värden fält för fält", () => {
  const p = sanitizeProfile({ version: 1, active: 2, slots: [{ chassis: "rocket", paint: 99, name: "x".repeat(40) }, null, null], total: -5, finished: ["moln", "mars", 7], best: { moln: [{ runId: 1 }, { runId: "a", timeMs: 100 }] } });
  assert.equal(p.slots[0].chassis, "sprint");
  assert.equal(p.slots[0].paint, 0);
  assert.equal(p.slots[0].name.length, 18);
  assert.equal(p.active, 0);
  assert.equal(p.total, 0);
  assert.deepEqual(p.finished, ["moln"]);
  assert.equal(p.best.moln.length, 1);
  assert.deepEqual(sanitizeProfile("trasig"), newProfile());
  const store = profileStore(memory({ [PROFILE_KEY]: "{{{" }));
  assert.equal(store.read().slots[0].chassis, "sprint");
});

test("K9 gammal demo migreras en gång utan att bli rekord", () => {
  const s = memory({ [DEMO_KEY]: JSON.stringify({ setup: [1, 1, 1, 1, 1], color: 2, total: 12, best: 16.62 }) });
  const p = profileStore(s).read();
  assert.equal(p.slots[0].wheels, "monster");
  assert.equal(p.slots[0].paint, 2);
  assert.equal(p.total, 12);
  assert.equal(p.prototypeMs, 16620);
  assert.deepEqual(p.best, {});
  assert.deepEqual(p.finished, []);
  s.setItem(DEMO_KEY, JSON.stringify({ setup: [0, 0, 0, 0, 0], color: 0, total: 999 }));
  assert.equal(profileStore(s).read().total, 12);
});

test("K9 nekad lagring fortsätter i minnet, och andra flikars värden läses före skrivning", () => {
  const denied = profileStore({ getItem() { throw new Error("denied"); }, setItem() {} });
  denied.update((p) => (p.total = 4));
  assert.equal(denied.read().total, 4);
  assert.equal(denied.memoryOnly, true);
  const s = memory();
  const a = profileStore(s);
  const b = profileStore(s);
  a.read();
  b.update((p) => (p.total = 7));
  a.update((p) => (p.total += 1));
  assert.equal(b.read().total, 8);
});
