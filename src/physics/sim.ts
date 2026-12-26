/** Deterministic vehicle and course simulation at 60 Hz. Renderer reads it, never writes it. */
import RAPIER from "@dimforge/rapier3d-compat";
import { onIce, windAt, type Point, type Track } from "../game/content.ts";
import { LEVELS, type Level } from "../game/level.ts";
import { BOOST_HEIGHT, boostSeconds, massOf, partsOf, type Build } from "../game/rules.ts";
import {
  centerX, curvature, edgeAt, gapAt, gearPosition, roadHeight, secretSide, segments, slopeX,
  SECRET_HALF,
  cratesAt,
} from "../game/track.ts";

export const DT = 1 / 60;
export const GRAVITY = 9.81;
const MAX_SPEED = 65;
const REST = 0.42;
const WHEEL_X = 1.395;
const WHEEL_Z = [-1.66, 1.59] as const;
const STIFFNESS = 38;
/** Collision groups: (membership << 16) | filter. Side guards only ever meet the rails. */
const ROAD_GROUP = 0x0001ffff;
const RAIL_GROUP = 0x0002ffff;
const HULL_GROUP = 0x00040003;
const GUARD_GROUP = 0x00080002;

/** lift: up (+) or down (-), only used by the helicopter. */
export interface Input { steer: number; brake: boolean; boost: boolean; lift?: number }
export const noInput = (): Input => ({ steer: 0, brake: false, boost: false });

export type SimEvent =
  | { type: "gem"; index: number }
  | { type: "crate"; index: number }
  | { type: "gate"; index: number }
  | { type: "hard"; cause: "crate" | "body"; absorbed: boolean }
  | { type: "detach"; part: "wing" | "cover" }
  | { type: "reset"; reason: "fall" | "flip" | "stuck" | "manual" | "ring"; from: { s: number; x: number; y: number; v: number } }
  | { type: "takeoff"; gap: number; magnet: number }
  | { type: "land"; speed: number }
  | { type: "clean"; gap: number }
  | { type: "secret" }
  | { type: "rail" }
  | { type: "pad"; index: number }
  | { type: "empty" }
  | { type: "finish" };

export interface Vec { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }

let ready: Promise<void> | null = null;
export const initPhysics = (): Promise<void> => (ready ??= RAPIER.init());

const rotate = (v: Vec, q: Quat): Vec => {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + q.y * tz - q.z * ty,
    y: v.y + q.w * ty + q.z * tx - q.x * tz,
    z: v.z + q.w * tz + q.x * ty - q.y * tx,
  };
};
const scaled = (v: Vec, k: number): Vec => ({ x: v.x * k, y: v.y * k, z: v.z * k });
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b));

/** Height of the chassis reference centre above flat ground at rest. */
export const rideHeight = (b: Build): number => REST - GRAVITY / (4 * STIFFNESS) + partsOf(b).wheel.radius;

interface Mass { mass: number; com: Vec; inertia: Vec }

/** Mass, centre of mass and principal inertia from the placed parts. */
export function massModel(b: Build, lostKg = 0, lostWing = false): Mass {
  const p = partsOf(b);
  const hubY = -(REST - 0.07);
  const points: [number, number, number, number][] = [
    [p.chassis.kg - lostKg, 0, -0.12, -0.3],
    [p.engine.kg, 0, 0.02, 1.45],
    [p.booster.kg, 0, BOOST_HEIGHT[b.mount], 1.7],
    [lostWing ? 0 : p.wing.kg, 0, 0.75, 1.95],
  ];
  for (const x of [-WHEEL_X, WHEEL_X]) for (const z of WHEEL_Z) points.push([p.wheel.kgEach, x, hubY, z]);
  if (p.extra && b.extra) points.push([p.extra.kg, 0, 0.12, b.extra.end === "front" ? -1.1 : 1.1]);
  const mass = points.reduce((a, q) => a + q[0], 0);
  const com = {
    x: 0,
    y: points.reduce((a, q) => a + q[0] * q[2], 0) / mass,
    z: points.reduce((a, q) => a + q[0] * q[3], 0) / mass,
  };
  // Point masses plus the chassis shell treated as a box.
  const box = { w: p.chassis.width, h: 0.9, l: 4.6 };
  const k = (p.chassis.kg - lostKg) / 12;
  const inertia = { x: k * (box.h ** 2 + box.l ** 2), y: k * (box.w ** 2 + box.l ** 2), z: k * (box.w ** 2 + box.h ** 2) };
  for (const [m, x, y, z] of points) {
    const dx = x - com.x;
    const dy = y - com.y;
    const dz = z - com.z;
    inertia.x += m * (dy * dy + dz * dz);
    inertia.y += m * (dx * dx + dz * dz);
    inertia.z += m * (dx * dx + dy * dy);
  }
  return { mass, com, inertia };
}

export class RunSim {
  readonly track: Track;
  readonly build: Build;
  readonly level: Level;
  private world: RAPIER.World;
  private body: RAPIER.RigidBody;
  private vehicle: RAPIER.DynamicRayCastVehicleController;
  private hull: RAPIER.Collider[] = [];
  private rails = new Set<number>();
  private events: SimEvent[] = [];
  private model: Mass;

  steps = 0;
  penaltyMs = 0;
  fuel = 1;
  boosting = false;
  /** Total seconds of boost used in this attempt. */
  boostUsed = 0;
  private idleBoost = 1;
  private emptyLock = false;
  steer = 0;
  steerAngle = 0;

  prevPosition: Vec;
  prevRotation: Quat;
  position: Vec;
  rotation: Quat;
  velocity: Vec = { x: 0, y: 0, z: 0 };
  s = 0;
  lateral = 0;
  grounded = 0;
  wheelDrop = [0, 0, 0, 0];
  wheelSpin = 0;

  nextGate = 0;
  gems = new Set<number>();
  crates = new Set<number>();
  pads = new Set<number>();
  clean = new Set<number>();
  secretFound = false;
  railTouched = false;
  finished = false;
  resets = 0;

  hits = 0;
  wingLost = false;
  coverLost = false;
  private shieldUsed = false;
  private hardLock = 0;

  /** Ravine flight state. magnet = extra downward acceleration. */
  private flight: { gap: number; from: number; magnet: number } | null = null;
  private window: { gap: number; time: number; ok: boolean; wheels: number } | null = null;
  private airTime = 0;
  private flipTime = 0;
  private stuckTime = 0;
  private slowTime = 0;
  private railLock = 0;

  constructor(track: Track, build: Build, start?: { s: number; speed: number }, level: Level = "normal") {
    this.track = track;
    this.build = build;
    this.level = level;
    this.world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
    this.world.timestep = DT;
    this.model = massModel(build);
    this.buildCourse();
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false));
    const p = partsOf(build);
    const half = p.chassis.width / 2;
    for (const [hx, hy, hz, y, z] of [
      [half * 0.92, 0.24, 2.45, 0, 0],
      [0.62, 0.28, 0.8, 0.5, 0.1],
    ] as const) {
      this.hull.push(
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, z).setDensity(0).setFriction(0.15).setRestitution(0.05).setCollisionGroups(HULL_GROUP),
          this.body,
        ),
      );
    }
    // Outer tyre faces, so the wheels cannot sink into or climb over a rail.
    for (const x of [-1, 1]) {
      this.hull.push(
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(0.15, 0.4, 2.3)
            .setTranslation(x * (WHEEL_X + 0.2), -0.35, -0.03)
            .setDensity(0)
            .setFriction(0)
            .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
            .setCollisionGroups(GUARD_GROUP),
          this.body,
        ),
      );
    }
    this.applyMass();
    this.vehicle = this.world.createVehicleController(this.body);
    this.vehicle.indexUpAxis = 1;
    this.vehicle.setIndexForwardAxis = 2;
    const travel = p.wheel.id === "monster" ? 0.28 : 0.2;
    for (const z of WHEEL_Z)
      for (const x of [-WHEEL_X, WHEEL_X]) {
        this.vehicle.addWheel({ x, y: 0, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, REST, p.wheel.radius);
        const i = this.vehicle.numWheels() - 1;
        // The front/rear split carries the rear weight bias without sagging.
        const bias = 1 + ((z < 0 ? -1 : 1) * this.model.com.z) / 1.6;
        this.vehicle.setWheelSuspensionStiffness(i, STIFFNESS * bias);
        this.vehicle.setWheelSuspensionCompression(i, 0.42 * 2 * Math.sqrt(STIFFNESS));
        this.vehicle.setWheelSuspensionRelaxation(i, 0.55 * 2 * Math.sqrt(STIFFNESS));
        this.vehicle.setWheelMaxSuspensionTravel(i, travel);
        this.vehicle.setWheelMaxSuspensionForce(i, this.model.mass * GRAVITY * 5);
      }
    const s = start?.s ?? 0;
    this.nextGate = track.gates.filter((g) => g <= s).length;
    this.place(s, start?.speed ?? 0);
    this.position = this.body.translation();
    this.rotation = this.body.rotation();
    this.prevPosition = this.position;
    this.prevRotation = this.rotation;
    this.world.step();
    this.place(s, start?.speed ?? 0);
    this.read();
    this.prevPosition = this.position;
    this.prevRotation = this.rotation;
  }

  dispose(): void {
    this.world.removeVehicleController(this.vehicle);
    this.world.free();
  }

  get timeMs(): number {
    return Math.round(this.steps * DT * 1000) + this.penaltyMs;
  }
  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.y, this.velocity.z);
  }
  /** Signed speed along the car's nose. */
  get forwardSpeed(): number {
    const f = rotate({ x: 0, y: 0, z: -1 }, this.rotation);
    return f.x * this.velocity.x + f.y * this.velocity.y + f.z * this.velocity.z;
  }
  /** Nose angle in radians, positive up. */
  get pitch(): number {
    return Math.asin(clamp(rotate({ x: 0, y: 0, z: -1 }, this.rotation).y, -1, 1));
  }
  get up(): Vec {
    return rotate({ x: 0, y: 1, z: 0 }, this.rotation);
  }
  get surfaceGrip(): number {
    return this.gripAt(this.s);
  }

  private gripAt(s: number): number {
    const w = partsOf(this.build).wheel;
    const k = 1 + 0.03 * this.build.tune[1];
    if (onIce(this.track, s) || this.track.weather === "snow") return w.snow * k;
    return (this.track.weather === "rain" ? w.grip * 0.83 : w.grip) * k;
  }

  private applyMass(): void {
    const m = this.model;
    this.body.setAdditionalMassProperties(m.mass, m.com, m.inertia, { x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.recomputeMassPropertiesFromColliders();
  }

  private buildCourse(): void {
    const t = this.track;
    const vertices: number[] = [];
    const indices: number[] = [];
    const rail = (s0: number, s1: number, side: number) => {
      const y0 = roadHeight(t, s0)!;
      const y1 = roadHeight(t, s1)!;
      const a = { x: centerX(t, s0) + side * edgeAt(t, s0, side), y: y0, z: -s0 };
      const b = { x: centerX(t, s1) + side * edgeAt(t, s1, side), y: y1, z: -s1 };
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dy, dz);
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));
      const cy = Math.cos(yaw / 2);
      const sy = Math.sin(yaw / 2);
      const cp = Math.cos(pitch / 2);
      const sp = Math.sin(pitch / 2);
      const c = this.world.createCollider(
        // Taller than it looks: a car must be deflected sideways, never ramped over the edge.
        RAPIER.ColliderDesc.cuboid(0.34, 1.2, len / 2 + 0.05)
          .setTranslation((a.x + b.x) / 2, (a.y + b.y) / 2 + 1.1, (a.z + b.z) / 2)
          .setRotation({ x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp })
          .setFriction(0)
          .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
          .setRestitution(0.2)
          .setCollisionGroups(RAIL_GROUP),
      );
      this.rails.add(c.handle);
    };
    for (const [s0, s1] of segments(t)) {
      const base = vertices.length / 3;
      for (const s of [s0, s1]) {
        const y = roadHeight(t, s)!;
        const x = centerX(t, s);
        vertices.push(x - edgeAt(t, s, -1) - 0.4, y, -s, x + edgeAt(t, s, 1) + 0.4, y, -s);
      }
      indices.push(base, base + 1, base + 3, base, base + 3, base + 2);
      rail(s0, s1, -1);
      rail(s0, s1, 1);
    }
    this.world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(vertices), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
        .setFriction(0.6)
        .setCollisionGroups(ROAD_GROUP),
    );
  }

  /** Puts the car upright on the road at s with the given forward speed. */
  place(s: number, speed: number): void {
    const t = this.track;
    const y = roadHeight(t, s) ?? 0;
    const yaw = -Math.atan(slopeX(t, s));
    const ramp = (roadHeight(t, s + 0.5) ?? y) - (roadHeight(t, s - 0.5) ?? y);
    const pitch = Math.atan(ramp);
    const cy = Math.cos(yaw / 2);
    const sy = Math.sin(yaw / 2);
    const cp = Math.cos(pitch / 2);
    const sp = Math.sin(pitch / 2);
    const q = { x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp };
    this.body.setTranslation({ x: centerX(t, s), y: y + rideHeight(this.build) + 0.03, z: -s }, true);
    this.body.setRotation(q, true);
    this.body.setLinvel(rotate({ x: 0, y: 0, z: -speed }, q), true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steer = 0;
    this.flight = null;
    this.window = null;
    this.airTime = 0;
  }

  private read(): void {
    this.position = this.body.translation();
    this.rotation = this.body.rotation();
    this.velocity = this.body.linvel();
    this.s = -this.position.z;
    this.lateral = this.position.x - centerX(this.track, this.s);
  }

  /** Manual or automatic return to the last passed gate, repaired, with a 2 s penalty. */
  reset(reason: "fall" | "flip" | "stuck" | "manual" = "manual"): void {
    if (this.finished) return;
    const from = { s: Math.round(this.s), x: +this.lateral.toFixed(1), y: +this.position.y.toFixed(1), v: Math.round(this.speed) };
    let s = this.nextGate > 0 ? this.track.gates[this.nextGate - 1]! : 0;
    for (const [a] of this.track.gaps) if (s < a && a - s < 55 && a - s >= 0) s = a - 55;
    // A gate on a ramp or right before one still needs the full approach.
    s = Math.max(0, s);
    this.place(s, 20);
    this.penaltyMs += LEVELS[this.level].penalty;
    this.resets++;
    this.fuel = Math.max(0.5, this.fuel);
    this.emptyLock = false;
    this.hits = 0;
    this.wingLost = false;
    this.coverLost = false;
    this.shieldUsed = false;
    this.flipTime = this.stuckTime = this.slowTime = 0;
    this.hardLock = 1;
    this.model = massModel(this.build);
    this.applyMass();
    this.read();
    this.prevPosition = this.position;
    this.prevRotation = this.rotation;
    this.events.push({ type: "reset", reason, from });
  }

  private hardHit(cause: "crate" | "body", end: "front" | "rear"): void {
    if (this.hardLock > 0) return;
    this.hardLock = 0.6;
    if (this.window) this.window.ok = false;
    const extra = this.build.extra;
    if (extra?.id === "shield" && extra.end === end && !this.shieldUsed) {
      this.shieldUsed = true;
      this.events.push({ type: "hard", cause, absorbed: true });
      return;
    }
    this.hits++;
    this.events.push({ type: "hard", cause, absorbed: false });
    const needed = this.build.chassis === "titan" ? 3 : 2;
    if (this.hits < needed || this.wingLost || this.coverLost) return;
    if (this.build.wing !== "none") {
      this.wingLost = true;
      this.events.push({ type: "detach", part: "wing" });
    } else {
      this.coverLost = true;
      this.events.push({ type: "detach", part: "cover" });
    }
    this.model = massModel(this.build, this.coverLost ? 9 : 0, this.wingLost);
    this.applyMass();
  }

  private force(f: Vec, at?: Vec): void {
    const impulse = scaled(f, DT);
    if (at) this.body.applyImpulseAtPoint(impulse, at, true);
    else this.body.applyImpulse(impulse, true);
  }

  private worldPoint(local: Vec): Vec {
    const r = rotate(local, this.body.rotation());
    const p = this.body.translation();
    return { x: p.x + r.x, y: p.y + r.y, z: p.z + r.z };
  }

  step(input: Input): SimEvent[] {
    this.events = [];
    if (this.finished) return this.events;
    this.steps++;
    this.prevPosition = this.position;
    this.prevRotation = this.rotation;
    const base = partsOf(this.build);
    // Upgrades: each level adds a little top speed and pull.
    const tune = this.build.tune;
    const p = { ...base, engine: { ...base.engine, maxMs: base.engine.maxMs + 0.8 * tune[0], newtons: base.engine.newtons * (1 + 0.03 * tune[0]) } };
    const mass = this.model.mass;
    const q = this.body.rotation();
    const v = this.body.linvel();
    const forward = rotate({ x: 0, y: 0, z: -1 }, q);
    const up = rotate({ x: 0, y: 1, z: 0 }, q);
    const speed = Math.hypot(v.x, v.y, v.z);
    const along = forward.x * v.x + forward.y * v.y + forward.z * v.z;
    const com = this.worldPoint(this.model.com);

    // Steering: short ramp, speed dependent lock, gentle road following when released.
    let want = clamp(input.steer, -1, 1);
    // Easy: a nudge back from the rails, unless the driver insists on going there.
    const out = Math.abs(this.lateral) - 5.5;
    if (LEVELS[this.level].assist && out > 0 && want * Math.sign(this.lateral) < 0.5) want = clamp(want - Math.sign(this.lateral) * Math.min(0.6, out * 0.25), -1, 1);
    this.steer += clamp(want - this.steer, -DT * 7, DT * 7);
    const fast = clamp((speed - 8) / (p.engine.maxMs - 8), 0, 1);
    const lock = ((28 - 19 * fast) * Math.PI) / 180;
    const heading = Math.atan2(forward.x, -forward.z);
    const road = Math.atan(slopeX(this.track, this.s));
    let angle = this.steer * lock;
    if (Math.abs(want) < 0.05) {
      const bend = curvature(this.track, this.s + speed * 0.12) * 3.25;
      angle += clamp((road - heading) * 0.9 + bend, -lock * 0.6, lock * 0.6) * (1 - Math.abs(this.steer));
    }
    this.steerAngle = angle;
    const grip = this.gripAt(this.s);
    const fade = clamp((p.engine.maxMs - along) / (p.engine.maxMs * 0.1), 0, 1);
    const drive = input.brake ? 0 : p.engine.newtons * fade;
    for (let i = 0; i < 4; i++) {
      this.vehicle.setWheelSteering(i, i < 2 ? -angle : 0);
      this.vehicle.setWheelFrictionSlip(i, grip * 2.1);
      this.vehicle.setWheelSideFrictionStiffness(i, clamp(grip * 0.95, 0.2, 1));
    }

    // Drive acts at centre-of-mass height so squat never unloads the front axle;
    // each grounded wheel contributes a quarter and the surface caps the total.
    if (drive > 0 && this.grounded) {
      const flat = scaled(forward, Math.min(drive, mass * GRAVITY * grip * 1.6) * (this.grounded / 4));
      this.force(flat, com);
    }

    // Fuel and boost.
    const wantBoost = input.boost && !input.brake;
    if (this.emptyLock && !input.boost && this.fuel >= 0.1) this.emptyLock = false;
    this.boosting = wantBoost && !this.emptyLock && this.fuel > 0;
    if (this.boosting) {
      this.fuel = Math.max(0, this.fuel - DT / boostSeconds(this.build));
      this.boostUsed += DT;
      this.idleBoost = 0;
      if (this.fuel <= 0) {
        this.emptyLock = true;
        this.events.push({ type: "empty" });
      }
      if (speed < MAX_SPEED) {
        const thrust = p.booster.newtons * (this.coverLost ? 0.8 : 1) * (this.grounded ? 1 : 0.7);
        this.force(scaled(forward, thrust), this.worldPoint({ x: 0, y: BOOST_HEIGHT[this.build.mount], z: 1.7 }));
      }
    } else {
      this.idleBoost += DT;
      if (this.idleBoost >= 0.5) this.fuel = Math.min(1, this.fuel + 0.14 * LEVELS[this.level].refill * DT);
    }

    // Drag, downforce, rolling resistance and brakes.
    if (speed > 0.1) {
      const drag = 0.5 * 1.225 * p.chassis.drag * 2.1 * speed * speed;
      this.force(scaled(v, -drag / speed), com);
    }
    if (!this.wingLost) this.force(scaled(up, -p.wing.downforce * speed * speed), com);
    if (this.grounded && speed > 0.4) {
      const dry = this.track.weather === "clear";
      let resist = 0.012 * mass * GRAVITY * (dry && p.wheel.id === "slick" ? 0.8 : 1);
      if (input.brake) resist += mass * 20 * clamp(grip, 0.4, 1.2);
      this.force(scaled(v, -Math.min(resist, (mass * speed) / DT) / speed), com);
    }

    this.stabilise(speed, up, road - heading);
    this.pathAssist(mass, speed);
    this.landingField(mass);

    this.vehicle.updateVehicle(DT, undefined, undefined, (c) => !this.rails.has(c.handle));
    const before = this.body.linvel();
    this.world.step();
    this.drift();
    this.read();
    this.afterStep(before, input);
    return this.events;
  }

  /** Side wind carries the car sideways while it is on the road. */
  private drift(): void {
    const wind = windAt(this.track, this.s);
    if (!wind || this.grounded < 2) return;
    const at = this.body.translation();
    this.body.setTranslation({ x: at.x + wind * DT, y: at.y, z: at.z }, true);
  }

  /** Arcade assists: predictable yaw on the ground, gentle damping and levelling in the air. */
  private stabilise(speed: number, up: Vec, headingError: number): void {
    const w = this.body.angvel();
    const i = this.model.inertia;
    if (this.grounded >= 2) {
      const grip = clamp(this.gripAt(this.s), 0.35, 1.25);
      const bend = curvature(this.track, this.s) * speed;
      const turn = -Math.tan(this.steerAngle) * Math.min(speed, 16) * 0.3;
      const assist = Math.abs(this.steer) < 0.05 ? -(headingError * 3 + bend) : turn - bend * 0.5;
      // At speed the nose stays within a few degrees of the road, so rails are brushed, not rammed.
      const limit = ((34 - 23 * clamp((speed - 10) / 24, 0, 1)) * Math.PI) / 180;
      const beyond = headingError - clamp(headingError, -limit, limit);
      const yaw = (assist - beyond * 14 - w.y) * i.y * 5 * grip;
      this.body.applyTorqueImpulse({ x: 0, y: yaw * DT, z: 0 }, true);
      // Keep the car planted through bends.
      const lean = rotate({ x: 0, y: 0, z: -1 }, this.body.rotation());
      const roll = w.x * lean.x + w.y * lean.y + w.z * lean.z;
      this.body.applyTorqueImpulse(scaled(lean, -roll * i.z * 5 * DT), true);
    } else if (up.y > 0.2) {
      // A car on its side or roof gets no help: it is reset instead.
      // Fast air rotation is damped softly; a weak levelling keeps a predictable attitude
      // while centre of mass and booster height remain clearly visible.
      const damp = Math.min(1, 1.1 * DT);
      this.body.applyTorqueImpulse({ x: -w.x * i.x * damp, y: -w.y * i.y * damp * 1.5, z: -w.z * i.z * damp * 2 }, true);
      const level = { x: -up.z, y: 0, z: up.x };
      this.body.applyTorqueImpulse({ x: level.x * i.x * 2.6 * DT, y: 0, z: level.z * i.z * 3.5 * DT }, true);
      // Past about 18 degrees the field catches the car, so a nosedive never becomes a tumble.
      const tilt = Math.acos(clamp(up.y, -1, 1));
      const excess = Math.max(0, tilt - 0.31);
      const flat = Math.hypot(level.x, level.z);
      if (excess && flat > 1e-3) {
        const k = (excess * 22 * DT) / flat;
        this.body.applyTorqueImpulse({ x: level.x * i.x * k, y: 0, z: level.z * i.z * k }, true);
      }
    }
  }

  /** Gentle steering help into the hidden path and safely back to the road again. */
  private pathAssist(mass: number, speed: number): void {
    const t = this.track;
    const side = secretSide(t);
    const from = this.s - t.secret[0];
    if (!this.grounded || from < -30 || from > SECRET_HALF + 4) return;
    const out = this.lateral * side;
    // Only a car already on that side, and not steering away, is guided in.
    if (out < 5 || this.steer * side < -0.3) return;
    let target = from < 0 ? 12 : out;
    // Never aim beyond where the rail will be shortly.
    // Widening rail is followed closely; the narrowing return is anticipated early.
    const looks = from < 0 ? [speed * 0.15, speed * 0.3] : [speed * 0.2, speed * 0.4, speed * 0.6];
    for (const ahead of looks) {
      target = Math.min(target, edgeAt(t, this.s + Math.max(2, ahead), side) - 2.2);
    }
    target = Math.max(target, 7);
    if (from >= 0 && out <= target) return;
    const v = this.body.linvel();
    const travel = Math.max(8, -v.z);
    const drift = (v.x - slopeX(t, this.s) * travel) * side;
    const wanted = clamp((target - out) * 4, -16, 9);
    if (from >= 0 && drift <= wanted) return;
    const accel = clamp((wanted - drift) * 6, -50, 25);
    this.force({ x: mass * accel * side, y: 0, z: 0 }, this.worldPoint(this.model.com));
  }

  /** Magnetic landing field: shortens fast jumps and cushions the touchdown. */
  private landingField(mass: number): void {
    const f = this.flight;
    if (!f || this.grounded) return;
    const gap = this.track.gaps[f.gap]!;
    const y = this.body.translation().y;
    const vy = this.body.linvel().y;
    const s = -this.body.translation().z;
    const pull = s < f.from + 58 ? f.magnet : 0;
    if (pull) this.force({ x: 0, y: -mass * pull, z: 0 }, this.worldPoint(this.model.com));
    this.guide(mass, s);
    const height = y - rideHeight(this.build);
    if (s > gap[1] - 1 && vy < -5 && height < 5 && height > -0.6) {
      const brake = Math.min(110, (vy * vy - 25) / (2 * Math.max(0.35, height)));
      this.force({ x: 0, y: mass * (brake + pull + GRAVITY * 0.5), z: 0 }, this.worldPoint(this.model.com));
    }
  }

  /**
   * The field also bends the flight along the road. Steering still moves the car sideways,
   * but a straight tangent can no longer carry it off a curving landing.
   */
  private guide(mass: number, s: number): void {
    const v = this.body.linvel();
    const travel = Math.max(10, -v.z);
    const lateral = this.body.translation().x - centerX(this.track, s);
    const inward = lateral - clamp(lateral, -6.5, 6.5);
    const drift = v.x - slopeX(this.track, s) * travel;
    const wanted = this.steer * 7 - inward * 2.5;
    const accel = curvature(this.track, s) * travel * travel + clamp((wanted - drift) * 3.5, -30, 30);
    this.force({ x: mass * accel, y: 0, z: 0 }, this.worldPoint(this.model.com));
    const q = this.body.rotation();
    const nose = rotate({ x: 0, y: 0, z: -1 }, q);
    const error = Math.atan(slopeX(this.track, s)) - Math.atan2(nose.x, -nose.z);
    const i = this.model.inertia;
    this.body.applyTorqueImpulse({ x: 0, y: -error * i.y * 8 * DT, z: 0 }, true);
  }

  private afterStep(before: Vec, input: Input): void {
    const t = this.track;
    const was = this.grounded;
    let grounded = 0;
    for (let i = 0; i < 4; i++) {
      const contact = this.vehicle.wheelIsInContact(i);
      if (contact) grounded++;
      this.wheelDrop[i] = contact ? (this.vehicle.wheelSuspensionLength(i) ?? REST) : Math.min(REST + 0.12, this.wheelDrop[i]! + DT);
    }
    this.grounded = grounded;
    this.wheelSpin += (this.forwardSpeed / partsOf(this.build).wheel.radius) * DT;
    this.hardLock = Math.max(0, this.hardLock - DT);
    this.railLock = Math.max(0, this.railLock - DT);

    this.contacts(before);
    this.flightState(was, before);
    this.collect();
    this.gates();
    if (!this.finished) this.safety(input);
  }

  private contacts(before: Vec): void {
    for (const hull of this.hull) {
      this.world.contactPairsWith(hull, (other) => {
        this.world.contactPair(hull, other, (manifold, flipped) => {
          if (!manifold.numContacts()) return;
          let deepest = 1;
          for (let i = 0; i < manifold.numContacts(); i++) deepest = Math.min(deepest, manifold.contactDist(i));
          if (deepest > 0.01) return;
          const n = manifold.normal();
          const sign = flipped ? -1 : 1;
          const closing = sign * (before.x * n.x + before.y * n.y + before.z * n.z);
          if (this.rails.has(other.handle)) {
            this.railTouched = true;
            if (this.railLock <= 0) {
              this.railLock = 0.4;
              this.events.push({ type: "rail" });
            }
          }
          if (Math.abs(closing) <= 8) return;
          // Which end of the car took the blow, for the bumper.
          const point = flipped ? manifold.localContactPoint2(0) : manifold.localContactPoint1(0);
          const local = point ? point.z + hull.translationWrtParent()!.z : -n.z * sign;
          this.hardHit("body", local > 0 ? "rear" : "front");
        });
      });
    }
  }

  private flightState(was: number, before: Vec): void {
    const t = this.track;
    this.airTime = this.grounded ? 0 : this.airTime + DT;
    if (!this.flight && !this.grounded && was) {
      const gap = t.gaps.findIndex(([a, b]) => this.s > a - 4 && this.s < b);
      if (gap >= 0) {
        const speed = Math.hypot(this.velocity.x, this.velocity.z);
        let magnet = 0;
        if (speed > 28) {
          const T = 46 / speed;
          const height = this.position.y - rideHeight(this.build);
          magnet = clamp((2 * (height + this.velocity.y * T)) / (T * T) - GRAVITY, 0, 60);
        }
        this.flight = { gap, from: this.s, magnet };
        this.events.push({ type: "takeoff", gap, magnet });
      }
    }
    if (this.flight && this.grounded && this.s > t.gaps[this.flight.gap]![1] - 3) {
      this.events.push({ type: "land", speed: -before.y });
      this.window = { gap: this.flight.gap, time: 0, ok: true, wheels: 0 };
      this.flight = null;
    } else if (this.flight && this.grounded && this.s < t.gaps[this.flight.gap]![1] - 3) {
      this.flight = null;
    } else if (!this.flight && !this.grounded && this.airTime > 0.25 && !was) {
      // no ravine: ordinary hop
    }
    const w = this.window;
    if (w) {
      w.time += DT;
      for (let i = 0; i < 4; i++) if (this.vehicle.wheelIsInContact(i)) w.wheels |= 1 << i;
      const road = this.roadNormal(this.s);
      const up = this.up;
      if (up.x * road.x + up.y * road.y + up.z * road.z < Math.cos((20 * Math.PI) / 180)) w.ok = false;
      if (w.time >= 0.35) {
        if (w.ok && w.wheels === 15 && !this.clean.has(w.gap)) {
          this.clean.add(w.gap);
          this.events.push({ type: "clean", gap: w.gap });
        }
        this.window = null;
      }
    }
  }

  private roadNormal(s: number): Vec {
    const a = roadHeight(this.track, s - 0.5);
    const b = roadHeight(this.track, s + 0.5);
    const k = a === null || b === null ? 0 : b - a;
    const len = Math.hypot(1, k);
    return { x: 0, y: 1 / len, z: k / len };
  }

  private near(point: Point, ds: number, dx: number): boolean {
    return Math.abs(this.s - point[0]) < ds && Math.abs(this.lateral - point[1]) < dx;
  }

  private collect(): void {
    const t = this.track;
    const swept = Math.abs(this.prevPosition.z - this.position.z) / 2;
    t.gems.forEach((g, index) => {
      if (this.gems.has(index) || !this.near(g, 2.3 + swept, 2.5)) return;
      const height = gapAt(t, g[0]) >= 0 ? 7 : (roadHeight(t, g[0]) ?? 0) + 1.62;
      if (Math.abs(this.position.y + 0.3 - height) > 3.2) return;
      this.gems.add(index);
      this.fuel = Math.min(1, this.fuel + 0.14);
      this.events.push({ type: "gem", index });
    });
    t.pads?.forEach((c, index) => {
      if (this.pads.has(index) || !this.grounded || !this.near(c, 3 + swept, 2.6)) return;
      this.pads.add(index);
      const v = this.body.linvel();
      const speed = Math.hypot(v.x, v.z);
      if (speed > 1) {
        const k = Math.max(1, Math.min(MAX_SPEED * 0.8, speed + 7) / speed);
        this.body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true);
        this.velocity = this.body.linvel();
      }
      this.fuel = Math.min(1, this.fuel + 0.35);
      this.events.push({ type: "pad", index });
    });
    cratesAt(t, this.steps * DT).forEach((c, index) => {
      if (this.crates.has(index) || !this.near(c, 3.3 + swept, 2.4)) return;
      if (this.position.y - (roadHeight(t, c[0]) ?? 0) > 3.3) return;
      this.crates.add(index);
      const v = this.body.linvel();
      const speed = Math.hypot(v.x, v.z);
      const keep = LEVELS[this.level].keep;
      this.body.setLinvel({ x: v.x * keep, y: v.y, z: v.z * keep }, true);
      this.velocity = this.body.linvel();
      this.events.push({ type: "crate", index });
      if (speed > 25 && this.level !== "easy") this.hardHit("crate", "front");
    });
    if (!this.secretFound && this.near(gearPosition(t), 3 + swept, 2.4) && this.position.y < 4) {
      this.secretFound = true;
      this.events.push({ type: "secret" });
    }
  }

  private gates(): void {
    const t = this.track;
    const gate = t.gates[this.nextGate];
    if (gate === undefined) return;
    const previous = -this.prevPosition.z;
    if (previous < gate && this.s >= gate && Math.abs(this.lateral) < 17 && this.position.y > -3) {
      this.events.push({ type: "gate", index: this.nextGate });
      this.nextGate++;
      if (this.nextGate === t.gates.length) {
        this.finished = true;
        this.events.push({ type: "finish" });
      }
    }
  }

  private safety(input: Input): void {
    const t = this.track;
    const floor = roadHeight(t, this.s) ?? 0;
    if (this.position.y < floor - 5 || this.position.y < -5) return this.reset("fall");
    // Skipping past a gate (for instance outside the rails) is never accepted.
    const gate = t.gates[this.nextGate]!;
    if (this.s > gate + 6) return this.reset("stuck");
    this.flipTime = this.up.y < 0.35 ? this.flipTime + DT : 0;
    if (this.flipTime > 1.5) return this.reset("flip");
    const side = Math.sign(this.lateral) || 1;
    const outside = Math.abs(this.lateral) > edgeAt(t, this.s, side) + 0.8;
    this.stuckTime = outside ? this.stuckTime + DT : 0;
    this.slowTime = this.speed < 1.2 && !input.brake && this.steps > 120 ? this.slowTime + DT : 0;
    if (this.stuckTime > 3 || this.slowTime > 3) return this.reset("stuck");
  }

  /** True while the car is beside the main road on the hidden path. */
  get onSecretPath(): boolean {
    return Math.abs(this.s - this.track.secret[0]) < SECRET_HALF && this.lateral * secretSide(this.track) > 10.2;
  }
}
