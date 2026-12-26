/** The plane model, with the same handle as a car so the stage and previews can use either. */
import * as T from "three";
import { PAINTS, type Build } from "../game/rules.ts";
import type { CarModel } from "./car.ts";
import { sideDecal } from "./decals.ts";
import { underglow, topperModel } from "./extras.ts";
import { HELI_RIDE } from "./heli.ts";
import { amber, batch, beam, box, cyl, discard, glass, group, gun, ice, loft, mesh, paintMaterial, red, rod, steel, white } from "./kit.ts";
import { rocket } from "./parts.ts";

/** Nose towards -X, like the other vehicles. */
export function buildPlane(build: Build): CarModel {
  const paint = paintMaterial(PAINTS[build.paint] ?? PAINTS[0]!);
  const root = new T.Group();
  const model = group(root);
  model.rotation.y = -Math.PI / 2;
  const body = group(model);
  const fixed = group(body);
  const kind = build.planeBody;
  const paper = kind === "papper";

  if (paper) {
    // A folded sheet: two sloping halves and a keel.
    for (const s of [-1, 1]) {
      loft(fixed, white, [[-2.3, 1.05, 1.09, 0.02], [1.9, 1.0, 1.04, 0.5]]);
      box(fixed, paint, 0.4, 0.82, s * 0.07, 2.9, 0.55, 0.03, 0.005);
    }
  } else {
    const fat = kind === "jetten" ? 0.8 : kind === "baron" ? 1.15 : 1;
    loft(fixed, paint, [
      [-2.15, 0.92, 1.3, 0.2 * fat],
      [-1.5, 0.7, 1.55, 0.48 * fat],
      [0.2, 0.62, 1.65, 0.52 * fat],
      [1.4, 0.85, 1.5, 0.3 * fat],
      [2.45, 1.08, 1.35, 0.09],
    ]);
    loft(fixed, glass, [
      [-0.9, 1.5, 1.6, 0.24 * fat],
      [-0.3, 1.55, 2.0, 0.34 * fat],
      [0.5, 1.55, 1.68, 0.2 * fat],
    ]);
    // Tail: fin and stabilisers.
    box(fixed, paint, 2.1, 1.8, 0, 0.62, 0.85, 0.09, 0.03).rotation.z = -0.35;
    box(fixed, white, 2.2, 1.28, 0, 0.55, 0.08, 1.9, 0.02);
    box(fixed, red, 2.36, 2.24, 0, 0.14, 0.14, 0.12);
    for (const s of [-1, 1]) mesh(fixed, new T.PlaneGeometry(0.75, 0.48), sideDecal(build.decal), 0.75, 1.18, s * 0.52 * fat).rotation.y = s < 0 ? Math.PI : 0;
  }
  // Wheels under the belly.
  for (const s of [-1, 1]) {
    rod(fixed, gun, [-0.55, 0.75, s * 0.3], [-0.7, 0.22, s * 0.72], 0.06);
    cyl(fixed, gun, -0.7, 0.22, s * 0.78, 0.22, 0.22, 0.16, "z", 14);
    cyl(fixed, steel, -0.7, 0.22, s * 0.87, 0.09, 0.09, 0.03, "z", 10);
  }
  batch(fixed);

  // Wings are separate so the garage can show them alone.
  const wingPart = group(body);
  const span = build.planeWing === "dubbel" ? 2.3 : 2.75;
  const trim = paper ? white : paint;
  if (build.planeWing === "delta") {
    for (const s of [-1, 1]) {
      const half = group(wingPart, 0, 1.05, s * 0.4);
      for (let k = 0; k < 6; k++) box(half, k > 3 ? amber : trim, 0.15 + k * 0.17, 0, s * (k * 0.4 + 0.2), 1.7 - k * 0.24, 0.07, 0.42, 0.02);
    }
  } else if (build.planeWing === "drake") {
    for (const s of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const x = -0.45 + k * 0.12,
          z = s * (0.65 + k * 0.62);
        box(wingPart, trim, x + k * 0.08, 1.1 + k * 0.09, z, 1.15 - k * 0.18, 0.07, 0.64, 0.02);
        rod(wingPart, amber, [x + 0.5, 1.12 + k * 0.09, z], [x + 1.0, 1.02 + k * 0.09, z + s * 0.2], 0.05);
      }
  } else {
    const heights = build.planeWing === "dubbel" ? [0.95, 2.2] : [1.05];
    for (const y of heights) {
      box(wingPart, trim, -0.35, y, 0, 0.95, 0.09, span * 2, 0.03);
      for (const s of [-1, 1]) box(wingPart, amber, -0.35, y + 0.005, s * (span - 0.2), 0.96, 0.095, 0.4, 0.02);
    }
    if (heights.length > 1) for (const s of [-1, 1]) for (const x of [-0.65, -0.1]) rod(wingPart, gun, [x, 0.98, s * 1.7], [x, 2.18, s * 1.7], 0.05);
  }
  batch(wingPart);

  const rocketPart = group(body);
  const pod = group(rocketPart, 1.2, 0.62, 0);
  pod.scale.setScalar(0.55);
  const b = ["twin", "giant", "triple", "quad", "plasma"].indexOf(build.booster);
  rocket(pod, Math.max(0, b), paint);
  batch(rocketPart);

  if (build.topper !== "none" && !paper) {
    const top = group(body, 1.05, 1.6, 0);
    topperModel(top, build.topper, paint);
    batch(top);
  }
  if (build.glow !== "none") underglow(group(body, 0, 0.3, 0), build.glow);

  const rotors: NonNullable<CarModel["rotors"]> = [];
  if (kind === "jetten") {
    const intake = group(body);
    for (const s of [-1, 1]) {
      cyl(intake, gun, 0.55, 1.15, s * 0.68, 0.24, 0.24, 1.2, "x", 14);
      cyl(intake, ice, -0.07, 1.15, s * 0.68, 0.17, 0.17, 0.06, "x", 14);
    }
    batch(intake);
  } else {
    const prop = group(body, paper ? -2.4 : -2.28, 1.1, 0);
    for (let j = 0; j < (kind === "baron" ? 3 : 2); j++) box(prop, steel, 0, 0, 0, 0.04, 1.35, 0.14, 0.008).rotation.x = (j * Math.PI) / (kind === "baron" ? 3 : 2);
    cyl(prop, amber, -0.08, 0, 0, 0.04, 0.14, 0.22, "x", 10);
    batch(prop);
    rotors.push({ part: prop, axis: "x", rate: 1.6 });
  }

  const flame = group(model, 2.15, 0.62, 0);
  cyl(flame, ice, 0.45, 0, 0, 0.001, 0.2, 0.9, "x", 12);
  cyl(flame, beam, 0.24, 0, 0, 0.04, 0.15, 0.48, "x", 12);
  flame.visible = false;

  return {
    root, body, wheels: [], hubs: [], springs: [], jets: [flame], rotors, wingPart, rocketPart, extraPart: null, radius: HELI_RIDE, bodyRest: 0,
    setDamage() {},
    setGhost() {
      root.traverse((o) => {
        const m = o as T.Mesh;
        if (!m.isMesh) return;
        const material = (m.material as T.Material).clone();
        material.transparent = true;
        material.opacity = 0.45;
        material.depthWrite = false;
        m.material = material;
        m.userData.ownMaterial = true;
      });
    },
    dispose() {
      root.traverse((o) => {
        const m = o as T.Mesh;
        if (m.userData.ownMaterial) (m.material as T.Material).dispose();
      });
      discard(root);
      root.removeFromParent();
    },
  };
}
