import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PARTS, STYLE, TRACKS } from "../src/game/content.ts";
import { awardRun, newProfile, sanitizeProfile } from "../src/game/profile.ts";
import { GROUPS, OPTIONS, defaultBuild, isOpen, meters, sanitizeBuild, unlockHint, unlocks } from "../src/game/rules.ts";
import { RunSim, drive, initPhysics } from "./driver.mjs";

await initPhysics();
/** The save of a player who had done everything in version 1.0.1. */
const old = () => sanitizeProfile(JSON.parse(readFileSync(new URL("./fixtures/profile-1.0.1.json", import.meta.url), "utf8")));
const added = [...GROUPS.flatMap((g) => OPTIONS[g]), ...Object.values(STYLE).flat()];

test("sparfilen från 1.0.1 läses utan att något går förlorat", () => {
  const raw = JSON.parse(readFileSync(new URL("./fixtures/profile-1.0.1.json", import.meta.url), "utf8"));
  const p = old();
  assert.deepEqual([p.total, p.finished, p.secrets, p.missions, p.active], [raw.total, raw.finished, raw.secrets, raw.missions, raw.active]);
  for (const i of [0, 1, 2]) assert.deepEqual(p.slots[i], { ...raw.slots[i], topper: "none", glow: "none", vehicle: "car", heliBody: "kolibri", heliRotor: "duo", planeBody: "sparven", planeWing: "raka", tune: [0, 0, 0] });
  for (const id of ["moln", "is", "natt"]) assert.deepEqual(p.best[id].map((r) => r.timeMs), raw.best[id].map((r) => r.timeMs));
});

test("med allt gjort sedan förut öppnas nästa bana, men inte alla nya saker på en gång", () => {
  const u = unlocks(old());
  assert.deepEqual(u.tracks, ["moln", "is", "natt", "lava"]);
  assert.deepEqual(u.items, ["Dekal: Molnvinge", "Dekal: Snökristall", "Dekal: Delad blixt", "Fälg: Guld", "Fälg: Frost", "Fälg: Plasma"]);
});

test("allt låst går att öppna genom att spela igenom alla banor", () => {
  const p = newProfile();
  let run = 0;
  for (let round = 0; round < 3; round++)
    for (const t of TRACKS) {
      if (!unlocks(p).tracks.includes(t.id)) continue;
      awardRun(p, { runId: "u" + ++run, trackId: t.id, build: defaultBuild(), timeMs: t.medalSeconds[0] * 1000, penaltyMs: 0, gems: t.gems.length, clean: t.gaps.length, secret: true, railTouched: false, boostUsed: 0, endedAt: run });
    }
  assert.equal(unlocks(p).tracks.length, TRACKS.length, "alla banor");
  const before = [p.finished.length, p.secrets.length, p.missions.length];
  for (const t of TRACKS)
    awardRun(p, { runId: "h-" + t.id, trackId: t.id, build: { ...defaultBuild(), vehicle: "heli" }, timeMs: t.heliSeconds[0] * 1000, penaltyMs: 0, gems: 5, clean: 0, secret: true, railTouched: false, boostUsed: 0, endedAt: ++run });
  assert.deepEqual([p.finished.length, p.secrets.length, p.missions.length], before, "flygning ändrar inte bilens framsteg");
  assert.equal(p.best["heli:moln"].length, 1);
  for (const x of added) assert.ok(isOpen(p, x.unlock), `${x.name}: ${x.unlock && unlockHint(x.unlock)}`);
  assert.equal(p.missions.length, TRACKS.length);
});

test("låsregler pekar på banor och uppdrag som finns", () => {
  for (const x of added) {
    if (!x.unlock) continue;
    for (const id of [x.unlock.finish, x.unlock.gear].filter(Boolean)) assert.ok(TRACKS.some((t) => t.id === id), x.name + " " + id);
    if (x.unlock.mission) assert.ok(TRACKS.some((t) => t.mission === x.unlock.mission), x.name);
    assert.ok(!unlockHint(x.unlock).includes("undefined"), x.name);
  }
});

test("mätarna är oförändrade för de ursprungliga delarna och håller 1–10 för alla", () => {
  assert.deepEqual(meters(defaultBuild()), [7, 7, 7]);
  assert.deepEqual(meters({ ...defaultBuild(), chassis: "titan", wheels: "monster", engine: "v8", booster: "giant", wing: "maxi" }), [5, 10, 8]);
  assert.deepEqual(meters({ ...defaultBuild(), chassis: "pil", wheels: "slick", engine: "ev", booster: "triple", wing: "none" }), [10, 4, 7]);
  for (const g of GROUPS) for (const p of OPTIONS[g]) for (const v of meters({ ...defaultBuild(), [g]: p.id })) assert.ok(v >= 1 && v <= 10, p.id);
});

test("färg, takprydnad och underljus saneras", () => {
  const b = sanitizeBuild({ paint: STYLE.paints.length - 1, topper: "krona", glow: "#3DF5FF" });
  assert.deepEqual([b.paint, b.topper, b.glow], [STYLE.paints.length - 1, "krona", "#3DF5FF"]);
  const bad = sanitizeBuild({ paint: 99, topper: "tomte", glow: "red" });
  assert.deepEqual([bad.paint, bad.topper, bad.glow], [0, "none", "none"]);
});

// Every new part must work on every track: each one alone, then all of them mixed.
const fresh = GROUPS.map((g) => OPTIONS[g].slice(3).map((p) => p.id));
const mixes = [0, 1].map((k) => Object.fromEntries(GROUPS.map((g, i) => [g, fresh[i][k]])));
const singles = GROUPS.flatMap((g, i) => fresh[i].map((id) => ({ [g]: id })));
test("varje ny del klarar de tre första banorna", () => {
  for (const patch of singles)
    for (const t of TRACKS.slice(0, 3)) {
      const sim = new RunSim(t, { ...defaultBuild(), ...patch });
      drive(sim, { boost: false });
      assert.ok(sim.finished && !sim.resets, `${t.id} ${JSON.stringify(patch)}`);
      sim.dispose();
    }
});
for (const patch of mixes)
  test(`bygge med nya delar (${patch.chassis}) klarar alla banor med och utan boost`, () => {
    for (const t of TRACKS)
      for (const boost of [false, true]) {
        const sim = new RunSim(t, { ...defaultBuild(), ...patch });
        drive(sim, { boost });
        assert.ok(sim.finished, `${t.id} boost ${boost}`);
        sim.dispose();
      }
  });

test("delarnas listor har unika id", () => {
  for (const list of [...Object.values(PARTS).filter(Array.isArray), ...Object.values(STYLE)]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
});

test("kristalluppdragen går att klara utan att nudda räcket", () => {
  for (const t of TRACKS.filter((x) => x.goal.kind === "gems")) {
    // A collector: always heads for the next crystal that no crate is in the way of.
    const lane = (s) => {
      const gem = t.gems.find(([at], i) => !s.gems.has(i) && at > s.s + 1);
      const crate = t.crates.find(([at], i) => !s.crates.has(i) && at > s.s - 3 && at < s.s + 30);
      if (crate && (!gem || crate[0] < gem[0] + 6) && Math.abs((gem?.[1] ?? 0) * 0.6 - crate[1]) < 3.4) return crate[1] > 0 ? crate[1] - 4.5 : crate[1] + 4.5;
      return gem ? gem[1] * 0.6 : 0;
    };
    const sim = new RunSim(t, defaultBuild());
    drive(sim, { lane });
    assert.ok(sim.finished && !sim.railTouched && sim.gems.size >= t.goal.n, `${t.id}: ${sim.gems.size} av ${t.goal.n}, räcke ${sim.railTouched}, klar ${sim.finished}`);
  }
});
