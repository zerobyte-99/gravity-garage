// B4: same start stretch, one change at a time. Prints the figures used in TEST_REPORT.md.
import { initPhysics, RunSim } from "./driver.mjs";
import { defaultBuild } from "../src/game/rules.ts";

await initPhysics();
const flat = { id: "flat", name: "Plan", length: 4000, gaps: [], gates: [4000], crates: [], gems: [], secret: [3900, 8], sky: "", weather: "clear", curve: [0, 0, 0, 0], medalSeconds: [1, 2, 3], mission: "clean" };
const idle = { steer: 0, brake: false, boost: false };
const run = (sim, n, input = idle) => { for (let i = 0; i < n; i++) sim.step(input); };
const sv = (v, d = 2) => v.toFixed(d).replace(".", ",");
const figures = (patch) => {
  const build = { ...defaultBuild(), ...patch };
  let sim = new RunSim(flat, build), steps = 0;
  while (sim.forwardSpeed < 80 / 3.6 && steps < 600) sim.step(idle), steps++;
  const t80 = steps / 60;
  run(sim, 60 * 25);
  const top = sim.forwardSpeed * 3.6;
  sim.dispose();
  sim = new RunSim({ ...flat, id: "snow", weather: "snow" }, build, { s: 0, speed: 20 });
  sim.body.setLinvel({ x: 9, y: 0, z: -20 }, true);
  run(sim, 60);
  const slide = sim.position.x;
  sim.dispose();
  sim = new RunSim(flat, build, { s: 0, speed: 20 });
  sim.body.setTranslation({ x: 0, y: 30, z: 0 }, true);
  run(sim, 60, { ...idle, boost: true });
  const nose = (sim.pitch * 180) / Math.PI;
  sim.dispose();
  return `| ${sv(t80)} | ${sv(top, 1)} | ${sv(slide)} | ${sv(nose, 1)} |`;
};
console.log("| Bygge | 0–80 km/h (s) | Toppfart (km/h) | Sidoglid på snö, 1 s (m) | Nosvinkel efter 1 s luftboost (°) |\n|---|---|---|---|---|");
for (const [name, patch] of [["Standard (V6)", {}], ["Elmotor", { engine: "ev" }], ["V8", { engine: "v8" }], ["Monsterhjul", { wheels: "monster" }], ["Slicks", { wheels: "slick" }], ["Låg raket", { mount: "low" }], ["Hög raket", { mount: "high" }]])
  console.log(`| ${name} ${figures(patch)}`);
