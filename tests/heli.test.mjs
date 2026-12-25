import { test } from "node:test";
import assert from "node:assert/strict";
import { HeliSim } from "../src/physics/heli.ts";
import { FLOOR, airGems, groundAt, ringsOf } from "../src/game/air.ts";
import { TRACKS } from "../src/game/content.ts";
import { defaultBuild } from "../src/game/rules.ts";
import { airpilot, drive } from "./driver.mjs";

const heli = (patch = {}) => ({ ...defaultBuild(), vehicle: "heli", ...patch });
// The slowest and the fastest climbing rotor, with and without boost.
const setups = [["långsam", { heliRotor: "duo" }, false], ["långsam med boost", { heliRotor: "duo" }, true], ["snabb med boost", { heliBody: "drake", heliRotor: "ring", booster: "giant" }, true], ["trög", { heliBody: "humla", heliRotor: "tandem" }, false]];

for (const track of TRACKS) {
  test(`H1 ${track.name}: helikoptern tar alla ringar utan återställning`, () => {
    for (const [name, patch, boost] of setups) {
      const sim = new HeliSim(track, heli(patch));
      drive(sim, { input: (s) => airpilot(s, { boost }) });
      assert.ok(sim.finished && sim.resets === 0, `${name}: ${sim.resets} återställningar, port ${sim.nextGate}`);
    }
  });
  test(`H2 ${track.name}: man måste styra och höja för att klara ringarna`, () => {
    for (const [name, input] of [["inget", () => ({ steer: 0, brake: false, boost: false })], ["bara sidled", (s) => ({ ...airpilot(s), lift: 0 })], ["bara höjd", (s) => ({ ...airpilot(s), steer: 0 })]]) {
      const sim = new HeliSim(track, heli());
      drive(sim, { input }, 60 * 90);
      assert.ok(sim.resets >= 3, `${name}: bara ${sim.resets} missar`);
    }
  });
}

test("H3 manuell återställning för aldrig helikoptern framåt och kostar 2 s", () => {
  for (const track of TRACKS) {
    const sim = new HeliSim(track, heli());
    let tried = 0;
    for (let i = 0; i < 60 * 80 && !sim.finished; i++) {
      sim.step(airpilot(sim));
      if (i % 90 === 45) {
        const [s, penalty] = [sim.s, sim.penaltyMs];
        sim.reset("manual");
        assert.ok(sim.s <= s + 1e-9, `${track.id} ${s} → ${sim.s}`);
        assert.equal(sim.penaltyMs, penalty + 2000);
        tried++;
      }
      if (tried > 6) break;
    }
  }
});

test("H4 ringar, kristaller och helikoptern håller sig över marken", () => {
  for (const track of TRACKS) {
    for (const spot of [...airGems(track), ...ringsOf(track)]) assert.ok(spot.y > groundAt(track, spot.s) + FLOOR, `${track.id} ${spot.s}`);
    const sim = new HeliSim(track, heli());
    for (let i = 0; i < 60 * 20; i++) {
      sim.step({ steer: 0, lift: -1, brake: false, boost: false });
      assert.ok(sim.position.y >= groundAt(track, sim.s) + FLOOR - 1e-6);
      if (sim.finished) break;
    }
  }
});
