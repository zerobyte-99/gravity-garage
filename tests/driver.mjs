/** Scripted driver used by headless physics tests. */
import { RunSim, initPhysics } from "../src/physics/sim.ts";
import { lineAt, ringsOf } from "../src/game/air.ts";
import { slopeX, edgeAt, gapAt } from "../src/game/track.ts";

export { RunSim, initPhysics };

/** Steers towards a lane, avoiding crates. */
export function autopilot(sim, { boost = false, lane = null } = {}) {
  const t = sim.track;
  let target = lane ? lane(sim) : 0;
  if (!lane) {
    const ahead = t.crates.filter(([s], i) => !sim.crates.has(i) && s > sim.s - 3 && s < sim.s + 75);
    if (ahead.length) {
      const [first] = ahead;
      const free = [-6.5, -2.5, 2.5, 6.5, 0].filter((x) => ahead.every(([s, cx]) => s - first[0] > 20 || Math.abs(x - cx) > 3.4));
      target = free.sort((a, b) => Math.abs(a - sim.lateral) - Math.abs(b - sim.lateral))[0] ?? 0;
    }
  }
  const look = 10 + sim.speed * 0.4;
  const off = sim.lateral - target;
  const q = sim.rotation;
  const fx = -2 * (q.x * q.z + q.w * q.y);
  const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
  const heading = Math.atan2(fx, -fz);
  const want = Math.atan(slopeX(t, sim.s + look * 0.3)) - Math.atan(off / look);
  const error = want - heading;
  const steer = Math.abs(off) < 1.2 && Math.abs(error) < 0.05 ? 0 : Math.max(-1, Math.min(1, error * 6));
  const air = sim.grounded ? null : Math.max(-1, Math.min(1, (target - sim.lateral) / 2));
  return { steer: air ?? steer, brake: false, boost: typeof boost === "function" ? boost(sim) : boost };
}

export function drive(sim, opts = {}, maxSteps = 60 * 90, onStep) {
  const events = [];
  for (let i = 0; i < maxSteps && !sim.finished; i++) {
    const input = opts.input ? opts.input(sim) : autopilot(sim, opts);
    for (const e of sim.step(input)) events.push({ ...e, s: +sim.s.toFixed(1), step: sim.steps });
    onStep?.(sim);
  }
  return events;
}

/** Flies for the next ring, or for the easy line between rings. */
export function airpilot(sim, { boost = false } = {}) {
  const ring = ringsOf(sim.track)[sim.nextGate];
  const near = ring && ring.s - sim.s < 45;
  const aim = near ? ring : lineAt(sim.track, sim.s + 20);
  const clamp = (n) => Math.max(-1, Math.min(1, n));
  return { steer: clamp((aim.x - sim.lateral) / 2), lift: clamp(aim.y - sim.position.y), brake: false, boost };
}
