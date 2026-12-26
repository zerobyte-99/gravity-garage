/** How one aircraft flies. */
export interface Flight {
  cruise: number; boost: number; slow: number;
  /** Sideways top speed and how quickly it changes, then the same for height, and the bank angle factor. */
  sway: number; swayRate: number; climb: number; climbRate: number; bank: number;
}
/** Arcade helicopter at 60 Hz. Same outward shape as RunSim, so the race screen and server treat them alike. */
import type { Track } from "../game/content.ts";
import { CEILING, FLOOR, SIDE, airBalloons, airGems, groundAt, lineAt, lineHeight, ringRadius, ringsOf, type Spot } from "../game/air.ts";
import { boostSeconds, heliPartsOf, type Build } from "../game/rules.ts";
import { LEVELS, type Level } from "../game/level.ts";
import { windAt } from "../game/content.ts";
import { centerX, slopeX } from "../game/track.ts";
import { DT, type Input, type Quat, type SimEvent, type Vec } from "./sim.ts";

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
/** Quaternion from yaw, then pitch, then roll. */
function attitude(yaw: number, pitch: number, roll: number): Quat {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(pitch / 2), Math.sin(pitch / 2), Math.cos(roll / 2), Math.sin(roll / 2)];
  return {
    x: cy * sp * cr + sy * cp * sr,
    y: sy * cp * cr - cy * sp * sr,
    z: cy * cp * sr - sy * sp * cr,
    w: cy * cp * cr + sy * sp * sr,
  };
}

function heliFlight(build: Build): Flight {
  const h = heliPartsOf(build);
  return {
    cruise: 29 + h.body.speed + h.rotor.speed + 0.7 * build.tune[0], boost: 12, slow: 13,
    sway: 11 * h.body.handling * (1 + 0.05 * build.tune[1]), swayRate: 34 * Math.max(1, h.body.handling) * (1 + 0.1 * build.tune[1]), climb: h.rotor.climb * (1 + 0.04 * build.tune[1]), climbRate: 40 * (1 + 0.1 * build.tune[1]), bank: 0.035,
  };
}

export class HeliSim {
  readonly track: Track;
  readonly build: Build;
  readonly level: Level;
  protected flight: Flight;
  steps = 0;
  penaltyMs = 0;
  fuel = 1;
  boosting = false;
  boostUsed = 0;
  private idleBoost = 1;
  private emptyLock = false;
  steer = 0;
  steerAngle = 0;
  private sway = 0;
  private climb = 0;
  private pace = 0;

  prevPosition: Vec;
  prevRotation: Quat;
  position: Vec = { x: 0, y: 4, z: 0 };
  rotation: Quat = { x: 0, y: 0, z: 0, w: 1 };
  velocity: Vec = { x: 0, y: 0, z: 0 };
  s = 0;
  lateral = 0;
  readonly grounded = 0;
  readonly wheelDrop = [0, 0, 0, 0];
  /** Rotor angle; the renderer spins the blades with it. */
  wheelSpin = 0;

  nextGate = 0;
  gems = new Set<number>();
  crates = new Set<number>();
  readonly clean = new Set<number>();
  readonly secretFound = false;
  readonly railTouched = false;
  readonly wingLost = false;
  readonly coverLost = false;
  finished = false;
  resets = 0;
  private rings: Spot[];
  private gemSpots: Spot[];

  constructor(track: Track, build: Build, level: Level = "normal", flight: Flight = heliFlight(build)) {
    this.track = track;
    this.build = build;
    this.level = level;
    this.flight = flight;
    this.rings = ringsOf(track);
    this.gemSpots = airGems(track);
    this.place(0, 0);
    this.prevPosition = this.position;
    this.prevRotation = this.rotation;
  }
  dispose(): void {}

  get timeMs(): number {
    return Math.round(this.steps * DT * 1000) + this.penaltyMs;
  }
  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.y, this.velocity.z);
  }

  /** Puts the helicopter on the ring line at s. */
  place(s: number, speed: number): void {
    const line = lineAt(this.track, s);
    this.s = s;
    this.lateral = line.x;
    this.pace = speed;
    this.sway = this.climb = this.steer = 0;
    this.pose(lineHeight(this.track, s));
    this.velocity = { x: 0, y: 0, z: -speed };
  }

  private pose(y: number): void {
    this.position = { x: centerX(this.track, this.s) + this.lateral, y, z: -this.s };
    const yaw = -Math.atan(slopeX(this.track, this.s)) - this.sway * 0.02;
    this.steerAngle = this.steer * 0.35;
    this.rotation = attitude(yaw, -clamp(this.pace / 260, 0, 0.16) + this.climb * 0.012, -this.sway * this.flight.bank);
  }

  step(input: Input): SimEvent[] {
    const events: SimEvent[] = [];
    if (this.finished) return events;
    this.steps++;
    this.prevPosition = this.position;
    this.prevRotation = this.rotation;
    const f = this.flight;

    const wantBoost = input.boost && !input.brake;
    if (this.emptyLock && !input.boost && this.fuel >= 0.1) this.emptyLock = false;
    this.boosting = wantBoost && !this.emptyLock && this.fuel > 0;
    if (this.boosting) {
      this.fuel = Math.max(0, this.fuel - DT / boostSeconds(this.build));
      this.boostUsed += DT;
      this.idleBoost = 0;
      if (this.fuel <= 0) {
        this.emptyLock = true;
        events.push({ type: "empty" });
      }
    } else {
      this.idleBoost += DT;
      if (this.idleBoost >= 0.5) this.fuel = Math.min(1, this.fuel + 0.14 * LEVELS[this.level].refill * DT);
    }

    // It flies forward by itself; boost and brake change how fast.
    const target = input.brake ? f.slow : f.cruise + (this.boosting ? f.boost : 0);
    this.pace += clamp(target - this.pace, -26 * DT, (this.boosting ? 22 : 13) * DT);
    const want = clamp(input.steer, -1, 1);
    this.steer += clamp(want - this.steer, -DT * 7, DT * 7);
    this.sway += clamp(want * f.sway - this.sway, -f.swayRate * DT, f.swayRate * DT);
    this.climb += clamp(clamp(input.lift ?? 0, -1, 1) * f.climb - this.climb, -f.climbRate * DT, f.climbRate * DT);

    this.s += this.pace * DT;
    this.lateral += (this.sway + windAt(this.track, this.s)) * DT;
    if (Math.abs(this.lateral) > SIDE) {
      this.lateral = clamp(this.lateral, -SIDE, SIDE);
      this.sway = 0;
    }
    const floor = groundAt(this.track, this.s) + FLOOR;
    const y = clamp(this.position.y + this.climb * DT, floor, CEILING);
    this.wheelSpin += DT * (24 + this.pace * 0.4);
    this.pose(y);
    this.velocity = { x: this.sway + slopeX(this.track, this.s) * this.pace, y: (y - this.prevPosition.y) / DT, z: -this.pace };

    this.collect(events);
    this.ringCheck(events);
    return events;
  }

  private touches(spot: Spot, ds: number, dx: number, dy: number): boolean {
    return Math.abs(this.s - spot.s) < ds && Math.abs(this.lateral - spot.x) < dx && Math.abs(this.position.y - spot.y) < dy;
  }

  private collect(events: SimEvent[]): void {
    this.gemSpots.forEach((g, index) => {
      if (this.gems.has(index) || !this.touches(g, 2.4, 2.6, 2.4)) return;
      this.gems.add(index);
      this.fuel = Math.min(1, this.fuel + 0.14);
      events.push({ type: "gem", index });
    });
    airBalloons(this.track, this.steps * DT).forEach((b, index) => {
      if (this.crates.has(index) || !this.touches(b, 2.2, 1.9, 1.7)) return;
      this.crates.add(index);
      this.pace *= LEVELS[this.level].airKeep;
      events.push({ type: "crate", index });
    });
  }

  private ringCheck(events: SimEvent[]): void {
    const ring = this.rings[this.nextGate];
    if (!ring || -this.prevPosition.z >= ring.s || this.s < ring.s) return;
    const last = this.nextGate === this.rings.length - 1;
    if (!last && Math.hypot(this.lateral - ring.x, this.position.y - ring.y) > ringRadius(this.track, this.level)) {
      events.push(...this.back("ring"));
      return;
    }
    events.push({ type: "gate", index: this.nextGate });
    this.nextGate++;
    if (this.nextGate === this.rings.length) {
      this.finished = true;
      events.push({ type: "finish" });
    }
  }

  /** Back to just before the ring that comes next, with a 2 s penalty. */
  private back(reason: "ring" | "manual"): SimEvent[] {
    const from = { s: Math.round(this.s), x: +this.lateral.toFixed(1), y: +this.position.y.toFixed(1), v: Math.round(this.speed) };
    const previous = this.nextGate > 0 ? this.rings[this.nextGate - 1]!.s : 0;
    // Never forwards: a reset must not save time, and the race server rejects jumps ahead.
    this.place(Math.min(this.s, Math.max(previous, this.rings[this.nextGate]!.s - 42)), 18);
    this.penaltyMs += LEVELS[this.level].penalty;
    this.resets++;
    this.fuel = Math.max(0.5, this.fuel);
    this.emptyLock = false;
    this.prevPosition = this.position;
    this.prevRotation = this.rotation;
    return [{ type: "reset", reason, from }];
  }

  reset(_reason: "manual" = "manual"): void {
    if (!this.finished) this.back("manual");
  }
}
