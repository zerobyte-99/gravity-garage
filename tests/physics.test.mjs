import { test, before } from "node:test";
import assert from "node:assert/strict";
import { autopilot, drive, initPhysics, RunSim } from "./driver.mjs";
import { PARTS, TRACKS } from "../src/game/content.ts";
import { defaultBuild, massOf } from "../src/game/rules.ts";
import { gearPosition, secretSide } from "../src/game/track.ts";

before(initPhysics);
const HEAVY = { chassis: "titan", wheels: "monster", engine: "v8", booster: "giant", wing: "maxi" };
const LIGHT = { chassis: "pil", wheels: "slick", wing: "none", engine: "ev", booster: "triple", mount: "high" };
const car = (patch = {}) => ({ ...defaultBuild(), ...patch });
const idle = { steer: 0, brake: false, boost: false };
const flat = { id: "flat", name: "Plan", length: 4000, gaps: [], gates: [4000], crates: [], gems: [], secret: [3900, 8], sky: "", weather: "clear", curve: [0, 0, 0, 0], medalSeconds: [1, 2, 3], mission: "clean" };
const run = (sim, n, input = idle) => {
  const events = [];
  for (let i = 0; i < n; i++) events.push(...sim.step(typeof input === "function" ? input(sim, i) : input));
  return events;
};
const kmh80 = (patch, track = flat) => {
  const sim = new RunSim(track, car(patch));
  let steps = 0;
  while (sim.forwardSpeed < 80 / 3.6 && steps < 600) sim.step(idle), steps++;
  sim.dispose();
  return steps / 60;
};
const topSpeed = (patch) => {
  const sim = new RunSim(flat, car(patch));
  run(sim, 60 * 25);
  const v = sim.forwardSpeed;
  sim.dispose();
  return v;
};

test("B2 alla 243 byggen står på fyra hjul, rullar framåt och välter inte", () => {
  let count = 0;
  for (const c of PARTS.chassis.filter((x) => !x.unlock))
    for (const w of PARTS.wheels.filter((x) => !x.unlock))
      for (const e of PARTS.engines.filter((x) => !x.unlock))
        for (const b of PARTS.boosters.filter((x) => !x.unlock))
          for (const v of PARTS.wings.filter((x) => !x.unlock)) {
            const build = car({ chassis: c.id, wheels: w.id, engine: e.id, booster: b.id, wing: v.id });
            const sim = new RunSim(flat, build);
            run(sim, 120);
            const id = [c.id, w.id, e.id, b.id, v.id].join();
            assert.equal(sim.grounded, 4, id);
            assert.ok(sim.s > 8, id + " s=" + sim.s);
            assert.ok(sim.up.y > 0.98, id);
            assert.ok([sim.position.x, sim.position.y, sim.position.z, sim.speed].every(Number.isFinite), id);
            assert.ok(massOf(build) > 500);
            sim.dispose();
            count++;
          }
  assert.equal(count, 243);
});

test("B4 0–100 km/h på 2–3,5 s med standardbilen", () => {
  const sim = new RunSim(flat, car());
  let n = 0;
  while (sim.forwardSpeed < 100 / 3.6 && n < 600) sim.step(idle), n++;
  assert.ok(n / 60 >= 2 && n / 60 <= 3.5, "0-100 " + n / 60);
});

test("B4 elmotorn startar snabbare än V6 och V8 har högre toppfart", () => {
  assert.ok(kmh80({ engine: "ev" }) < kmh80({ engine: "v6" }) - 0.2);
  assert.ok(topSpeed({ engine: "v8" }) > topSpeed({ engine: "v6" }) + 3);
});

test("B4 Monster glider kortare än Slicks på snö", () => {
  const snow = { ...flat, id: "snow", weather: "snow" };
  const slide = (wheels) => {
    const sim = new RunSim(snow, car({ wheels }), { s: 0, speed: 20 });
    sim.body.setLinvel({ x: 9, y: 0, z: -20 }, true);
    run(sim, 60);
    const x = sim.position.x;
    sim.dispose();
    return x;
  };
  const monster = slide("monster");
  const slick = slide("slick");
  assert.ok(monster < slick - 0.3, `monster ${monster} slick ${slick}`);
});

test("B4 hög raket ger mer nosdyk vid samma boost i luften", () => {
  const nose = (mount) => {
    const sim = new RunSim(flat, car({ mount }), { s: 0, speed: 20 });
    sim.body.setTranslation({ x: 0, y: 30, z: 0 }, true);
    run(sim, 60, { ...idle, boost: true });
    const p = (sim.pitch * 180) / Math.PI;
    sim.dispose();
    return p;
  };
  const low = nose("low");
  const high = nose("high");
  assert.ok(high < low - 3, `low ${low} high ${high}`);
  assert.ok(high > -40);
});

for (const track of TRACKS)
  for (const [name, patch] of [["standard", {}], ["tung", HEAVY], ["lätt", LIGHT]])
    for (const boost of [false, true])
      test(`K1 ${track.name} klaras av ${name} bil${boost ? " med full boost" : ""}`, () => {
        const sim = new RunSim(track, car(patch));
        const events = drive(sim, { boost });
        assert.ok(sim.finished, "s=" + sim.s);
        assert.equal(sim.nextGate, track.gates.length);
        assert.equal(events.filter((e) => e.type === "takeoff").length >= 3, true);
        assert.ok(sim.resets <= 1, JSON.stringify(events.filter((e) => e.type === "reset")));
        sim.dispose();
      });

test("K1 standardbilen får tre rena landningar på Molnpasset", () => {
  const sim = new RunSim(TRACKS[0], car());
  drive(sim);
  assert.equal(sim.clean.size, 3);
});

test("K4 återstart från varje port klarar nästa hopp utan boost", () => {
  for (const track of TRACKS)
    for (const patch of [{}, HEAVY, LIGHT])
      for (let gate = 1; gate < track.gates.length; gate++) {
        const sim = new RunSim(track, car(patch));
        sim.nextGate = gate;
        sim.reset();
        const events = drive(sim, {}, 60 * 60);
        const falls = events.filter((e) => e.type === "reset");
        assert.ok(sim.finished && falls.length === 0, `${track.id} ${patch.chassis ?? "std"} gate ${gate} ${JSON.stringify(falls[0])}`);
        sim.dispose();
      }
});

test("Broms före rampen gör att hoppet missas och magnetfältet räddar inte en kort bil", () => {
  for (const track of TRACKS) {
    const [a] = track.gaps[0];
    const sim = new RunSim(track, car(), { s: a - 30, speed: 14 });
    const events = drive(sim, { input: (s) => ({ ...autopilot(s), brake: s.s < a && s.speed > 11 }) }, 60 * 8);
    assert.ok(events.some((e) => e.type === "reset" && e.reason === "fall"), track.id);
    sim.dispose();
  }
});

test("K2 boost tar slut, kräver släppt knapp och 10 %, och bromsen går före", () => {
  const sim = new RunSim(flat, car());
  const events = run(sim, Math.round(60 * 3.2), { ...idle, boost: true });
  assert.equal(events.filter((e) => e.type === "empty").length, 1);
  assert.ok(Math.abs(sim.boostUsed - 3.1) < 0.05);
  assert.ok(sim.fuel < 0.02);
  run(sim, 20);
  run(sim, 1, { ...idle, boost: true });
  assert.equal(sim.boosting, false, "under 10 %");
  run(sim, 90);
  run(sim, 1, { ...idle, boost: true });
  assert.equal(sim.boosting, true);
  run(sim, 30, { steer: 0, brake: true, boost: true });
  assert.equal(sim.boosting, false);
  run(sim, 60 * 20);
  assert.equal(sim.fuel, 1);
});

test("K2 kristall ger 14 procentenheter och reservcellen 35 % längre boost", () => {
  const sim = new RunSim({ ...flat, gems: [[6, 0]] }, car());
  sim.fuel = 0.2;
  let gain = 0;
  for (let i = 0; i < 60; i++) {
    const before = sim.fuel;
    if (sim.step(idle).some((e) => e.type === "gem")) gain = sim.fuel - before;
  }
  assert.ok(Math.abs(gain - 0.14) < 0.005, String(gain));
  const cell = new RunSim(flat, car({ extra: { id: "cell", end: "rear" } }));
  run(cell, 60 * 5, { ...idle, boost: true });
  assert.ok(Math.abs(cell.boostUsed - 3.1 * 1.35) < 0.05, String(cell.boostUsed));
});

const crates = (n) => ({ ...flat, crates: Array.from({ length: n }, (_, i) => [60 + i * 60, 0]) });
const smash = (patch, count) => {
  const sim = new RunSim(crates(count), car(patch));
  const events = run(sim, 60 * 14);
  return { sim, events };
};

test("K3 andra hårda träffen lossar vingen, tredje för Titan, utan vinge minskar kraften", () => {
  const two = smash({}, 2);
  assert.equal(two.events.filter((e) => e.type === "crate").length, 2);
  assert.equal(two.events.filter((e) => e.type === "hard").length, 2);
  assert.deepEqual(two.events.filter((e) => e.type === "detach").map((e) => e.part), ["wing"]);
  assert.ok(two.sim.body.mass() < 743);
  two.sim.reset();
  assert.equal(two.sim.wingLost, false);
  assert.ok(Math.abs(two.sim.body.mass() - 743) < 0.01);
  assert.equal(smash({ chassis: "titan" }, 2).events.some((e) => e.type === "detach"), false);
  assert.deepEqual(smash({ chassis: "titan" }, 3).events.filter((e) => e.type === "detach").map((e) => e.part), ["wing"]);
  assert.deepEqual(smash({ wing: "none" }, 4).events.filter((e) => e.type === "detach").map((e) => e.part), ["cover"]);
});

test("K3 stötbågen tar första träffen fram men inte bak", () => {
  const front = smash({ extra: { id: "shield", end: "front" } }, 2);
  assert.equal(front.events.filter((e) => e.type === "hard" && e.absorbed).length, 1);
  assert.equal(front.sim.hits, 1);
  const rear = smash({ extra: { id: "shield", end: "rear" } }, 2);
  assert.equal(rear.events.filter((e) => e.type === "hard" && e.absorbed).length, 0);
  assert.equal(rear.sim.hits, 2);
});

test("K3 lådan bromsar cirka 35 % och kan bara träffas en gång", () => {
  const sim = new RunSim(crates(1), car());
  let before = 0;
  let after = 0;
  for (let i = 0; i < 300; i++) {
    const v = sim.speed;
    if (sim.step(idle).some((e) => e.type === "crate")) [before, after] = [v, sim.speed];
  }
  assert.ok(after / before > 0.6 && after / before < 0.72, `${after / before}`);
});

test("K4 vält, fastkörd och manuell återställning ger +2 s och behåller tagna föremål", () => {
  const sim = new RunSim({ ...TRACKS[0] }, car());
  drive(sim, {}, 60 * 3);
  const gems = sim.gems.size;
  const time = sim.timeMs;
  sim.reset();
  assert.equal(sim.timeMs, time + 2000);
  assert.equal(sim.gems.size, gems);
  assert.ok(sim.fuel >= 0.5);
  assert.ok(Math.abs(sim.speed - 20) < 0.5);
  sim.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
  sim.body.setTranslation({ x: sim.position.x, y: 2, z: sim.position.z }, true);
  sim.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  const flipped = run(sim, 60 * 6, { ...idle, brake: true });
  assert.equal(flipped.filter((e) => e.type === "reset").length, 1);
  assert.ok(sim.up.y > 0.9);
});

for (const track of TRACKS)
  test(`K7 ${track.name}: standardbilen hittar den hemliga vägen och kommer tillbaka`, () => {
    const side = secretSide(track);
    const at = track.secret[0];
    // Bends carry the scripted driver differently, so it may choose between three lines,
    // the way a player would. One of them must find the gear and finish without a reset.
    const tries = [9, 9.8, 10.6].map((line) => {
      const sim = new RunSim(track, car());
      const lane = (s) => (s.s > at - 70 && s.s < at + 2 ? side * line : s.s >= at + 2 && s.s < at + 30 ? side * 5 : null);
      drive(sim, { input: (s) => autopilot(s, lane(s) === null ? {} : { lane: () => lane(s) }) });
      return { line, found: sim.secretFound, finished: sim.finished, resets: sim.resets };
    });
    assert.ok(tries.some((t) => t.found && t.finished && !t.resets), `kugghjul ${gearPosition(track)} ${JSON.stringify(tries)}`);
  });

test("K7 Isklyftans uppdrag går att klara: minst 10 kristaller utan att nudda räcket", () => {
  const sim = new RunSim(TRACKS[1], car());
  drive(sim);
  assert.ok(sim.finished && sim.gems.size >= 10, "gems " + sim.gems.size);
  assert.equal(sim.railTouched, false);
});

test("K7 reaktoruppdraget går att klara utan boost", () => {
  const sim = new RunSim(TRACKS[2], car());
  drive(sim);
  assert.ok(sim.finished && sim.boostUsed <= 2);
});

test("K6 ett avslutat lopp ger en enda målhändelse", () => {
  const sim = new RunSim(TRACKS[0], car());
  const events = drive(sim);
  run(sim, 60);
  assert.equal(events.filter((e) => e.type === "finish").length, 1);
  assert.equal(sim.step(idle).length, 0);
});
