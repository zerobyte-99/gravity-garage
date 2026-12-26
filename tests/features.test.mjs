/** 1.2.0: plane, difficulty levels, upgrades, challenges and the 1.1.0 save. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HeliSim } from "../src/physics/heli.ts";
import { PlaneSim } from "../src/physics/plane.ts";
import { ringRadius } from "../src/game/air.ts";
import { TRACKS, PARTS, STYLE, windAt } from "../src/game/content.ts";
import { LEVEL_IDS, levelTrack } from "../src/game/level.ts";
import { CHALLENGES, UPGRADE_COST, balance, bonus, spent } from "../src/game/challenges.ts";
import { OPTIONS, PLANE_GROUPS, VEHICLES, defaultBuild, isOpen, medalTimes, recordKey, sanitizeBuild, unlockHint } from "../src/game/rules.ts";
import { awardRun, newProfile, sanitizeProfile } from "../src/game/profile.ts";
import { PROTOCOL } from "../src/game/protocol.ts";
import { Rooms } from "../server/rooms.ts";
import { RunSim, airpilot, drive, initPhysics } from "./driver.mjs";

await initPhysics();
const Sim = { car: RunSim, heli: HeliSim, plane: PlaneSim };
/** One headless run with the scripted driver on the given level. */
function fly(t, level, patch, boost) {
  const build = { ...defaultBuild(), ...patch };
  const track = levelTrack(t, level);
  const sim = build.vehicle === "car" ? new RunSim(track, build, undefined, level) : new Sim[build.vehicle](track, build, level);
  if (build.vehicle === "car") drive(sim, { boost });
  else drive(sim, { input: (s) => airpilot(s, { boost }) });
  const out = { finished: sim.finished, resets: sim.resets, timeMs: sim.timeMs };
  sim.dispose();
  return out;
}

const planes = [
  ["långsam", { planeBody: "papper", planeWing: "raka" }, false],
  ["långsam med boost", { planeBody: "sparven", planeWing: "dubbel" }, true],
  ["snabb med boost", { planeBody: "baron", planeWing: "delta", booster: "giant" }, true],
  ["kvick", { planeBody: "papper", planeWing: "drake" }, false],
];
for (const t of TRACKS)
  test(`P1 ${t.name}: planet tar alla ringar utan återställning`, () => {
    for (const [name, patch, boost] of planes) {
      const r = fly(t, "normal", { vehicle: "plane", ...patch }, boost);
      assert.ok(r.finished && r.resets === 0, `${name}: ${r.resets} återställningar`);
    }
  });

for (const level of LEVEL_IDS)
  test(`D1 ${level}: alla banor går att klara med bil, helikopter och plan, och guld går att ta`, () => {
    const bad = [];
    for (const t of TRACKS)
      for (const vehicle of VEHICLES) {
        let runs = [true, false].map((boost) => fly(t, level, { vehicle }, boost)).filter((r) => r.finished);
        // A player may pick another starter engine or rocket for the car.
        if (vehicle === "car" && !(Math.min(...runs.map((r) => r.timeMs)) <= medalTimes(t, vehicle, level)[0] * 1000))
          runs = runs.concat(PARTS.engines.filter((x) => !x.unlock).flatMap((e) => PARTS.boosters.filter((x) => !x.unlock).map((b) => fly(t, level, { engine: e.id, booster: b.id }, true))).filter((r) => r.finished));
        const gold = medalTimes(t, vehicle, level)[0] * 1000;
        const best = Math.min(...runs.map((r) => r.timeMs));
        if (!(best <= gold)) bad.push(`${t.id} ${vehicle}: ${best} mot guld ${gold}`);
      }
    assert.deepEqual(bad, []);
  });

test("D2 nivåerna skiljer sig: hinder, ringar, straff och tankning; Normal är banan oförändrad", () => {
  for (const t of TRACKS) {
    assert.equal(levelTrack(t, "normal"), t);
    const [easy, hard] = [levelTrack(t, "easy"), levelTrack(t, "hard")];
    assert.ok(easy.crates.length < t.crates.length && hard.crates.length > t.crates.length, `${t.id}: ${easy.crates.length} < ${t.crates.length} < ${hard.crates.length}`);
    assert.deepEqual([easy.gaps, hard.gaps, easy.gates, hard.gates], [t.gaps, t.gaps, t.gates, t.gates]);
    assert.ok(ringRadius(t, "easy") > ringRadius(t) && ringRadius(t, "hard") < ringRadius(t));
  }
  for (const [level, penalty] of [["easy", 1000], ["normal", 2000], ["hard", 3000]]) {
    const sim = new HeliSim(TRACKS[0], { ...defaultBuild(), vehicle: "heli" }, level);
    sim.reset();
    assert.equal(sim.penaltyMs, penalty);
  }
});

test("V1 sidvind finns bara på de nya banorna och knuffar farkosten", () => {
  assert.ok(TRACKS.slice(0, 12).every((t) => !t.winds));
  for (const t of TRACKS.slice(12)) {
    assert.ok(t.winds.length >= 1, t.id);
    for (const [a, b, push] of t.winds) assert.ok(windAt(t, (a + b) / 2) === push && b > a && b < t.length, t.id);
  }
  const t = TRACKS.find((x) => x.id === "storm");
  const drift = (track) => {
    const sim = new HeliSim(track, { ...defaultBuild(), vehicle: "heli" });
    // Inside the first gust and short of the next ring, where a miss would send it back.
    sim.place(95, 30);
    for (let i = 0; i < 20; i++) sim.step({ steer: 0, lift: 0, brake: false, boost: false });
    return sim.lateral;
  };
  assert.ok(Math.abs(drift(t) - drift({ ...t, winds: undefined })) > 1);
});

test("U1 helt uppgraderade fordon klarar alla banor och flyger snabbare", () => {
  for (const t of TRACKS)
    for (const vehicle of VEHICLES) {
      const full = [true, false].map((boost) => fly(t, "normal", { vehicle, tune: [3, 3, 3] }, boost));
      assert.ok(full.every((r) => r.finished), `${t.id} ${vehicle}`);
      if (vehicle !== "car") assert.ok(full[1].timeMs < fly(t, "normal", { vehicle }, false).timeMs, `${t.id} ${vehicle} inte snabbare`);
    }
  assert.deepEqual(sanitizeBuild({ tune: [9, -1, "x"] }).tune, [3, 0, 0]);
});

const run = (p, t, vehicle, level, i) =>
  awardRun(p, { runId: `${vehicle}-${level}-${t.id}-${i}`, trackId: t.id, build: { ...defaultBuild(), vehicle }, level, timeMs: medalTimes(t, vehicle, level)[0] * 1000, penaltyMs: 0, gems: t.gems.length, clean: t.gaps.length, secret: true, railTouched: false, boostUsed: 0, endedAt: i });

test("C1 utmaningar betalar en gång, och uppgraderingar dras från saldot utan att röra totalen", () => {
  const p = newProfile();
  let i = 0;
  const paid = [];
  for (const t of TRACKS.slice(0, 6)) paid.push(...run(p, t, "car", "normal", ++i).challenges.map((c) => c.id));
  assert.ok(paid.includes("mal6"));
  assert.deepEqual(run(p, TRACKS[0], "car", "normal", ++i).challenges.filter((c) => paid.includes(c.id)), []);
  assert.equal(new Set(p.claimed).size, p.claimed.length);
  const before = balance(p);
  assert.equal(before, p.total + bonus(p));
  p.upgrades.car = [2, 0, 0];
  assert.equal(spent(p), UPGRADE_COST[0] + UPGRADE_COST[1]);
  assert.equal(balance(p), before - spent(p));
  const loaded = sanitizeProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual([loaded.upgrades, loaded.claimed.toSorted(), loaded.total, balance(loaded)], [p.upgrades, p.claimed.toSorted(), p.total, balance(p)]);
});

test("C2 allt går att öppna och alla utmaningar att klara; varje nivå har egna rekord", () => {
  const p = newProfile();
  let i = 0;
  for (let round = 0; round < 3; round++)
    for (const t of TRACKS) for (const vehicle of VEHICLES) run(p, t, vehicle, "normal", ++i);
  for (const t of TRACKS) run(p, t, "car", "hard", ++i);
  assert.deepEqual(CHALLENGES.filter((c) => !p.claimed.includes(c.id)).map((c) => c.id), []);
  for (const x of [...PLANE_GROUPS.flatMap((g) => OPTIONS[g]), ...Object.values(STYLE).flat(), ...PARTS.planeBodies, ...PARTS.planeWings])
    assert.ok(isOpen(p, x.unlock), `${x.name}: ${x.unlock && unlockHint(x.unlock)}`);
  assert.equal(p.best.moln.length > 0 && p.best[recordKey("moln", "car", "hard")].length, 1);
  assert.ok(p.best[recordKey("moln", "plane")].length);
  assert.equal(sanitizeProfile(JSON.parse(JSON.stringify(p))).best["@hard"], undefined);
  assert.equal(sanitizeProfile(JSON.parse(JSON.stringify(p))).best["moln@hard"].length, 1);
});

test("S1 sparfilen från 1.1.0 läses utan att något går förlorat", () => {
  const raw = JSON.parse(readFileSync(new URL("./fixtures/profile-1.1.0.json", import.meta.url), "utf8"));
  const p = sanitizeProfile(raw);
  assert.deepEqual([p.total, p.finished, p.secrets, p.missions, p.active, p.level], [raw.total, raw.finished, raw.secrets, raw.missions, raw.active, "normal"]);
  assert.deepEqual(Object.keys(p.best).sort(), Object.keys(raw.best).sort());
  for (const key of Object.keys(raw.best)) assert.deepEqual(p.best[key].map((r) => r.timeMs), raw.best[key].map((r) => r.timeMs));
  for (const [i, slot] of raw.slots.entries()) if (slot) for (const [k, v] of Object.entries(slot)) assert.deepEqual(p.slots[i][k], v, `plats ${i} ${k}`);
  assert.deepEqual(p.upgrades, { car: [0, 0, 0], heli: [0, 0, 0], plane: [0, 0, 0] });
  assert.ok(balance(p) >= raw.total);
});

test("R1 familjeracet: värdens fordon och nivå gäller, utan uppgraderingar", () => {
  let now = 1000;
  const rooms = new Rooms(() => now, () => "123456");
  const client = () => {
    const inbox = [];
    const c = rooms.connect((x) => inbox.push(JSON.parse(x)));
    let seq = 0;
    return { send: (type, payload) => ((now += 30), c.receive(JSON.stringify({ v: PROTOCOL, type, seq: ++seq, payload }))), last: (type) => inbox.filter((m) => m.type === type).at(-1)?.payload };
  };
  const host = client();
  host.send("create", { name: "Nova", trackId: "dyn", level: "hard", build: { ...defaultBuild(), vehicle: "plane", tune: [3, 3, 3] } });
  const guest = client();
  guest.send("join", { code: "123456", name: "Bo", build: { ...defaultBuild(), tune: [3, 3, 3] } });
  const lobby = guest.last("lobby");
  assert.deepEqual([lobby.vehicle, lobby.level], ["plane", "hard"]);
  assert.deepEqual(lobby.players.map((x) => [x.build.vehicle, x.build.tune]), [["plane", [0, 0, 0]], ["plane", [0, 0, 0]]]);
  guest.send("ready", { value: true, build: { ...defaultBuild(), tune: [3, 3, 3] } });
  assert.deepEqual(host.last("lobby").players[1].build.tune, [0, 0, 0]);
  host.send("start", {});
  assert.equal(guest.last("prepare").level, "hard");
});
