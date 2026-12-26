/** Headless lap results. "Normal" must keep giving exactly these after rule changes. */
import { writeFile } from "node:fs/promises";
import { HeliSim } from "../src/physics/heli.ts";
import { TRACKS } from "../src/game/content.ts";
import { defaultBuild } from "../src/game/rules.ts";
import { RunSim, airpilot, drive, initPhysics } from "./driver.mjs";

export async function laps() {
  await initPhysics();
  const out = {};
  for (const t of TRACKS.slice(0, 12))
    for (const boost of [false, true]) {
      const car = new RunSim(t, defaultBuild());
      drive(car, { boost });
      const heli = new HeliSim(t, { ...defaultBuild(), vehicle: "heli" });
      drive(heli, { input: (s) => airpilot(s, { boost }) });
      out[`${t.id}${boost ? "+boost" : ""}`] = [car, heli].map((s) => [s.timeMs, s.gems.size, s.resets, s.finished]);
      car.dispose();
    }
  return out;
}
if (process.argv[2] === "write") await writeFile("tests/fixtures/laps-1.1.0.json", JSON.stringify(await laps()) + "\n");
