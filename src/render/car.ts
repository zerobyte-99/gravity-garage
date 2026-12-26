/**
 * Assembles a whole vehicle. The returned root is in physics space (+Y up, -Z forward)
 * with its origin on the ground below the car at rest.
 */
import * as T from "three";
import { PARTS } from "../game/content.ts";
import { PAINTS, type Build } from "../game/rules.ts";
import { sideDecal } from "./decals.ts";
import { extraModel, topperModel, underglow } from "./extras.ts";
import { buildHeli } from "./heli.ts";
import { buildPlane } from "./plane.ts";
import { amber, batch, beam, box, cyl, discard, glowMaterial, group, gun, ice, paintMaterial, rod } from "./kit.ts";
import { engine, rocket, shell, wheelModel, wing } from "./parts.ts";

export const WHEEL_X = 1.395;
export const AXLES = [-1.66, 1.59] as const;
/** How far the high rocket mount sits above the low one (matches the 0.38 m in the simulation). */
const HIGH_LIFT = 0.38;

export interface CarModel {
  root: T.Group;
  /** Sprung body; bounce it for feedback. */
  body: T.Group;
  wheels: T.Group[];
  hubs: T.Group[];
  springs: T.Group[];
  jets: T.Group[];
  wingPart: T.Group;
  rocketPart: T.Group;
  extraPart: T.Group | null;
  /** Spinning rotors; only helicopters have them. */
  rotors?: { part: T.Group; axis: "x" | "y" | "z"; rate: number }[];
  radius: number;
  bodyRest: number;
  setDamage(wingLost: boolean, coverLost: boolean): void;
  setGhost(): void;
  dispose(): void;
}

const index = (list: { id: string }[], id: string) => Math.max(0, list.findIndex((p) => p.id === id));

/** Mount positions in model space (nose -X), relative to the body group. */
export const MOUNTS = {
  low: new T.Vector3(1.7, 1.47, 0),
  high: new T.Vector3(1.7, 1.47 + HIGH_LIFT, 0),
  front: new T.Vector3(-1.72, 1.19, 0),
  rear: new T.Vector3(2.72, 0.72, 0),
};

export function buildCar(build: Build): CarModel {
  if (build.vehicle === "heli") return buildHeli(build);
  if (build.vehicle === "plane") return buildPlane(build);
  const c = index(PARTS.chassis, build.chassis);
  const w = index(PARTS.wheels, build.wheels);
  const e = index(PARTS.engines, build.engine);
  const b = index(PARTS.boosters, build.booster);
  const v = index(PARTS.wings, build.wing);
  const radius = PARTS.wheels[w]!.radius;
  const color = PAINTS[build.paint] ?? PAINTS[0]!;
  const paint = paintMaterial(color);
  const hubGlow = build.rim === "std" ? ice : glowMaterial(build.rim);
  const hubPaint = build.rim === "std" ? paint : paintMaterial(build.rim);

  const root = new T.Group();
  const model = group(root);
  model.rotation.y = -Math.PI / 2;
  const bodyRest = radius - 0.58;
  const body = group(model, 0, bodyRest, 0);
  const high = build.mount === "high";
  const lift = high ? HIGH_LIFT : 0;

  const fixed = group(body);
  shell(fixed, c, paint, sideDecal(build.decal));
  engine(group(fixed, 1.49, 1.17, 0), e, paint);
  if (high) for (const s of [-1, 1]) rod(fixed, gun, [1.62, 1.3, s * 0.4], [1.72, 1.75, s * 0.14], 0.085);
  batch(fixed);

  if (build.topper !== "none") {
    const top = group(body, 0.12, 1.94, 0);
    topperModel(top, build.topper, paint);
    batch(top);
  }
  if (build.glow !== "none") underglow(group(model, 0, 0.04, 0), build.glow);

  const rocketPart = group(body);
  const makeRocket = (covers: boolean) => {
    discard(rocketPart);
    rocket(group(rocketPart, 1.7, 1.47 + lift, 0), b, paint, covers);
    batch(rocketPart);
  };
  makeRocket(true);
  const wingPart = group(body);
  const wingY = (v === 1 || v === 3 ? 2.36 : 2.13) + (high ? 0.34 : 0);
  wing(group(wingPart, 1.99, wingY, 0), v, paint);
  // An empty, clearly visible bracket where no wing is mounted.
  if (v === 2) for (const s of [-1, 1]) box(wingPart, gun, 1.95, 1.62 + lift * 0.3, s * 0.49, 0.2, 0.16, 0.12, 0.03);
  if (high && v !== 2) for (const s of [-1, 1]) rod(wingPart, gun, [1.9, 1.5, s * 0.49], [1.9, 1.95, s * 0.49], 0.055);
  batch(wingPart);

  let extraPart: T.Group | null = null;
  if (build.extra) {
    const at = MOUNTS[build.extra.end];
    extraPart = group(body, at.x, at.y, at.z);
    if (build.extra.id === "shield") extraPart.position.set(build.extra.end === "front" ? -2.95 : 2.55, 0.62, 0);
    extraModel(extraPart, build.extra.id, build.extra.end === "front");
    batch(extraPart);
  }

  const wheels: T.Group[] = [];
  const hubs: T.Group[] = [];
  const springs: T.Group[] = [];
  // Wheel order matches the simulation: front left, front right, rear left, rear right.
  for (const x of AXLES)
    for (const s of [-1, 1]) {
      const hub = group(model, x, radius, WHEEL_X * s);
      const flip = group(hub);
      if (s < 0) flip.rotation.y = Math.PI;
      const wheel = wheelModel(flip, w, hubPaint, hubGlow) as T.Group;
      wheel.userData.sign = s;
      hubs.push(hub);
      wheels.push(wheel);
      const spring = group(body, x, 0.61, 1.26 * s);
      const top = new T.Vector3(0, 0.69, -0.474 * s);
      rod(spring, gun, [0, 0, 0], [top.x, top.y, top.z], 0.089);
      for (let j = 0; j < 7; j++) cyl(spring, amber, 0, 0.19 + j * 0.064, -(0.13 + j * 0.043) * s, 0.133, 0.133, 0.034).rotation.x = -s * 0.59;
      batch(spring);
      springs.push(spring);
    }

  const jets: T.Group[] = [];
  const nozzles = [2, 1, 3, 4, 2][b]!;
  for (let i = 0; i < nozzles; i++) {
    const g = group(model, 2.53, radius + 0.89 + lift, (i - (nozzles - 1) / 2) * [1.42, 0, 0.8, 0.56, 1.42][b]!);
    cyl(g, ice, 0.58, 0, 0, 0.001, [0.22, 0.359, 0.176, 0.15, 0.27][b]!, 1.16, "x", 12);
    cyl(g, beam, 0.31, 0, 0, 0.055, 0.242, 0.62, "x", 12);
    g.visible = false;
    jets.push(g);
  }

  let wingLost = false;
  let coverLost = false;
  return {
    root, body, wheels, hubs, springs, jets, wingPart, rocketPart, extraPart, radius, bodyRest,
    setDamage(noWing, noCover) {
      if (noWing !== wingLost) wingPart.visible = !(wingLost = noWing);
      if (noCover !== coverLost) makeRocket(!(coverLost = noCover));
    },
    setGhost() {
      root.traverse((o) => {
        const mesh = o as T.Mesh;
        if (!mesh.isMesh) return;
        const m = (mesh.material as T.Material).clone();
        m.transparent = true;
        m.opacity = 0.45;
        m.depthWrite = false;
        mesh.material = m;
        mesh.userData.ownMaterial = true;
      });
    },
    dispose() {
      root.traverse((o) => {
        const mesh = o as T.Mesh;
        if (mesh.userData.ownMaterial) (mesh.material as T.Material).dispose();
      });
      discard(root);
      root.removeFromParent();
    },
  };
}
