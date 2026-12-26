/**
 * Writes the tracks after the three original ones into content/tracks.json.
 * Deterministic: the same recipe always gives the same road. Run again after editing a recipe.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { crateAllowed, xorshift32 } from "../src/game/mix.ts";
import { RAMP_LENGTH, curvature } from "../src/game/track.ts";

const file = new URL("../content/tracks.json", import.meta.url);
const original = JSON.parse(readFileSync(file)).filter((t) => ["moln", "is", "natt"].includes(t.id));

const RECIPES = [
  // id, name, world, weather, length, jumps, widest, curve, sliding crates, pads, goal, unlock, { first ramp, side winds }
  ["lava", "Lavaleden", "lava", "clear", 820, 4, 26, [8.2, 0.027, -3.2, 0.047], 0, 2, { kind: "noreset", n: 0 }],
  ["magma", "Magmasprånget", "lava", "clear", 900, 4, 30, [8.6, 0.029, -3, 0.05], 2, 2, { kind: "clean", n: 4 }],
  ["tempel", "Tempelstigen", "djungel", "rain", 940, 5, 27, [9, 0.024, -3.6, 0.044], 2, 3, { kind: "gems", n: 16 }],
  ["lian", "Lianravinen", "djungel", "rain", 1000, 5, 30, [8, 0.031, -3, 0.053], 3, 3, { kind: "secret", n: 1 }],
  ["mane", "Månbanan", "rymd", "clear", 1060, 5, 31, [9.4, 0.023, -3.4, 0.046], 3, 4, { kind: "boost", n: 2.5 }],
  ["komet", "Kometslingan", "rymd", "clear", 1150, 6, 32, [8.8, 0.028, -3.2, 0.049], 4, 4, { kind: "clean", n: 5 }],
  ["glodkarna", "Glödkärnan", "lava", "clear", 1080, 6, 30, [9.2, 0.03, -3, 0.052], 5, 3, { kind: "noreset", n: 0 }, { kind: "gears", n: 3 }],
  ["vral", "Djungelvrålet", "djungel", "rain", 1180, 6, 31, [9.6, 0.026, -3.6, 0.047], 6, 4, { kind: "gems", n: 20 }, { kind: "missions", n: 4 }],
  ["galax", "Galaxfinalen", "rymd", "clear", 1320, 7, 32, [9.8, 0.027, -3.4, 0.048], 7, 5, { kind: "clean", n: 6 }, { kind: "golds", n: 4 }],
  // Desert and candy land. They continue the chain after Kometslingan, have side winds and bend the other way.
  ["dyn", "Dynstigen", "oken", "clear", 1020, 4, 28, [-11, 0.022, 3.4, 0.052], 1, 3, { kind: "clean", n: 4 }, undefined, { first: 210, winds: [[330, 420, 2.5], [640, 730, -2.5]] }],
  ["storm", "Sandstormen", "oken", "clear", 1120, 5, 29, [-9, 0.031, 3.8, 0.044], 3, 3, { kind: "noreset", n: 0 }, undefined, { first: 170, winds: [[90, 160, -3.5], [380, 470, 3.5], [610, 700, -4], [850, 950, 4]] }],
  ["oas", "Oasrakan", "oken", "clear", 1240, 6, 31, [-13, 0.019, 2.8, 0.057], 4, 5, { kind: "boost", n: 3 }, undefined, { first: 150, winds: [[470, 560, -3], [900, 990, 3]] }],
  ["klubba", "Klubbvägen", "godis", "clear", 1160, 6, 30, [-8, 0.031, 2.6, 0.055], 5, 4, { kind: "gems", n: 18 }, undefined, { first: 190, winds: [[520, 600, 3]] }],
  ["socker", "Sockerstormen", "godis", "snow", 1260, 7, 31, [-10, 0.029, 4, 0.047], 6, 4, { kind: "secret", n: 1 }, undefined, { first: 160, winds: [[260, 330, 3.5], [560, 650, -3.5], [930, 1020, 4]] }],
  ["regnbage", "Regnbågsfinalen", "godis", "rain", 1420, 8, 32, [-12, 0.027, 3.6, 0.054], 8, 6, { kind: "clean", n: 7 }, undefined, { first: 180, winds: [[300, 390, -4], [680, 770, 4], [1080, 1180, -4]] }],
];

const MOVED = { vral: 355, dyn: 828, oas: 1064, socker: 1119 };

function make([id, name, world, weather, length, jumps, widest, curve, sliders, pads, goal, unlock, { first = 130, winds } = {}], n) {
  const rnd = xorshift32(7919 * (n + 1) + 13);
  const pick = (a, b) => a + (rnd() % (b - a + 1));
  const lane = () => [-5, 0, 5][rnd() % 3];
  const span = (length - first - 120) / jumps;
  const gaps = Array.from({ length: jumps }, (_, i) => {
    const a = first + Math.round(i * span) + pick(0, 8);
    return [a, a + pick(22, widest)];
  });
  const gates = [40];
  gaps.forEach(([, b], i) => {
    gates.push(b + 24);
    const next = gaps[i + 1];
    if (next && next[0] - 56 > b + 56) gates.push(next[0] - 56);
  });
  gates.push(length);
  /** Road without ramp, ravine or landing within the margins. */
  const free = (s, before = 12, after = 30) => s > 30 && s < length - 20 && gaps.every(([a, b]) => s < a - RAMP_LENGTH - before || s > b + after);

  const spots = [];
  for (let s = 60; s < length - 40; s++) if (free(s - 30, 0, 0) && free(s, 4, 6) && free(s + 24, 0, 0)) spots.push(s);
  // The hidden path goes where the road is calm, so a child can steer in from a normal lane.
  const bend = (s) => Math.max(...Array.from({ length: 21 }, (_, k) => Math.abs(curvature({ curve }, s - 70 + k * 5))));
  const calm = [...spots].sort((a, b) => bend(a) - bend(b)).slice(0, Math.ceil(spots.length * 0.12));
  // Hand-picked where the deterministic choice could not be reached by the test driver.
  const secretS = MOVED[id] ?? calm[rnd() % calm.length];
  const secret = [secretS, rnd() % 2 ? 8 : -8];
  const away = (s) => Math.abs(s - secretS) > 30;

  const gems = [];
  for (let s = 26; s < length - 12; s += pick(30, 38)) if (!gaps.some(([a, b]) => s > a - 8 && s < b + 8)) gems.push([s, s < 40 ? 0 : lane()]);
  for (const [a, b] of gaps) gems.push([Math.round((a + b) / 2), 0]);
  gems.sort((x, y) => x[0] - y[0]);

  const pad = [];
  const movers = [];
  const crates = [];
  const candidates = [];
  for (let s = 55; s < length - 25; s += 3) if (free(s) && away(s)) candidates.push(s);
  const takeSpread = (count, apart, others, make) => {
    const out = [];
    for (let k = 0; k < 400 && out.length < count; k++) {
      const s = candidates[rnd() % candidates.length];
      if ([...others, ...out].every(([o]) => Math.abs(o - s) >= apart)) out.push(make(s));
    }
    return out.sort((x, y) => x[0] - y[0]);
  };
  pad.push(...takeSpread(pads, 34, [], (s) => [s, lane()]));
  movers.push(...takeSpread(sliders, 30, pad, (s) => [s, pick(35, 55) / 10, pick(30, 46) / 10]));
  const wanted = 10 + jumps;
  for (let k = 0; k < 600 && crates.length < wanted; k++) {
    const s = candidates[rnd() % candidates.length];
    const x = lane();
    if ([...pad, ...movers].some(([o]) => Math.abs(o - s) < 16)) continue;
    // Fifteen metres apart, so that mix mode can never wall off all three lanes.
    if (crates.some(([o]) => Math.abs(o - s) < 15)) continue;
    if (crateAllowed({ gaps }, s, x, gems, crates)) crates.push([s, x]);
  }
  crates.sort((a, b) => a[0] - b[0]);
  return {
    id, name, world, length, gaps, gates, crates, gems, secret, pads: pad, movers, sky: world, weather, curve,
    medalSeconds: [0, 0, 0], mission: id, goal, ...(unlock ? { unlock } : {}), ...(winds ? { winds } : {}),
  };
}

const previous = Object.fromEntries(JSON.parse(readFileSync(file)).map((t) => [t.id, t]));
// Medal times are measured afterwards, so a new run keeps the ones already there.
const made = RECIPES.map(make).map((t) => ({ ...t, medalSeconds: previous[t.id]?.medalSeconds ?? t.medalSeconds, heliSeconds: previous[t.id]?.heliSeconds ?? [0, 0, 0], planeSeconds: previous[t.id]?.planeSeconds ?? [0, 0, 0] }));
writeFileSync(file, JSON.stringify([...original.map((t) => ({ ...t, planeSeconds: t.planeSeconds ?? [0, 0, 0] })), ...made], null, 2) + "\n");
for (const t of made) console.log(t.id, t.length, "jumps", t.gaps.length, "gates", t.gates.length, "crates", t.crates.length, "sliders", t.movers.length, "pads", t.pads.length, "gems", t.gems.length, "secret", t.secret.join());
