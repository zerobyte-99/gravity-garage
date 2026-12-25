import { drive, initPhysics, RunSim } from "./driver.mjs";
import { TRACKS } from "../src/game/content.ts";
import { defaultBuild, formatTime } from "../src/game/rules.ts";
await initPhysics();
const builds = {
  std: {},
  heavy: { chassis: "titan", wheels: "monster", engine: "v8", booster: "giant", wing: "maxi" },
  light: { chassis: "pil", wheels: "slick", wing: "none", engine: "ev", booster: "triple", mount: "high" },
};
for (const t of TRACKS)
  for (const boost of [false, true])
    for (const [name, b] of Object.entries(builds)) {
      const sim = new RunSim(t, { ...defaultBuild(), ...b });
      const ev = drive(sim, { boost }, 60 * 80);
      const resets = ev.filter((e) => e.type === "reset").map((e) => `${e.reason}${JSON.stringify(e.from)}`);
      const lands = ev.filter((e) => e.type === "land").map((e) => e.speed.toFixed(1));
      console.log(t.id, boost ? "boost" : "     ", name.padEnd(5), sim.finished ? "ok " : "NO ", formatTime(sim.timeMs).padStart(8), "gems", sim.gems.size, "clean", sim.clean.size, "hard", ev.filter((e) => e.type === "hard" && e.cause === "body").length, "land", lands.join("/"), resets.slice(0, 4).join(" "));
      sim.dispose();
    }
