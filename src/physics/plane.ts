/** The plane: the same course as the helicopter, but faster, banked and never slow. */
import type { Track } from "../game/content.ts";
import { planePartsOf, type Build } from "../game/rules.ts";
import type { Level } from "../game/level.ts";
import { HeliSim, type Flight } from "./heli.ts";

export function planeFlight(build: Build): Flight {
  const p = planePartsOf(build);
  const handling = p.body.handling * p.wing.handling * (1 + 0.05 * build.tune[1]);
  return {
    cruise: 36 + p.body.speed + p.wing.speed + 0.7 * build.tune[0], boost: 14, slow: 26,
    // Wide, smooth turns: a high top rate that takes a moment to reach.
    sway: 12 * handling, swayRate: 40 * (1 + 0.1 * build.tune[1]), climb: p.wing.climb * (1 + 0.04 * build.tune[1]), climbRate: 28 * (1 + 0.1 * build.tune[1]), bank: 0.075,
  };
}

export class PlaneSim extends HeliSim {
  constructor(track: Track, build: Build, level: Level = "normal") {
    super(track, build, level, planeFlight(build));
  }
}
