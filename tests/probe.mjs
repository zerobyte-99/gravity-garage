import { drive, initPhysics, RunSim } from "./driver.mjs";
import { TRACKS } from "../src/game/content.ts";
import { defaultBuild, formatTime } from "../src/game/rules.ts";
await initPhysics();
const [trackArg = "0", boost = "0", every = "0", patch = "{}"] = process.argv.slice(2);
const sim = new RunSim(TRACKS[+trackArg], { ...defaultBuild(), ...JSON.parse(patch) });
let top = 0;
const ev = drive(sim, { boost: boost === "1" }, 60 * 80, (s) => {
  top = Math.max(top, s.speed);
  if (+every && s.steps % +every === 0)
    console.log(`t=${(s.steps / 60).toFixed(2)} s=${s.s.toFixed(1)} lat=${s.lateral.toFixed(1)} y=${s.position.y.toFixed(2)} v=${s.speed.toFixed(1)} vy=${s.velocity.y.toFixed(1)} g=${s.grounded} pitch=${((s.pitch * 180) / Math.PI).toFixed(1)} up=${s.up.y.toFixed(2)}`);
});
for (const e of ev) if (!["gate", "gem"].includes(e.type)) console.log(JSON.stringify(e));
console.log("finished", sim.finished, formatTime(sim.timeMs), "gems", sim.gems.size, "clean", sim.clean.size, "resets", sim.resets, "top", top.toFixed(1), "s", sim.s.toFixed(0), "boost", sim.boostUsed.toFixed(1));
