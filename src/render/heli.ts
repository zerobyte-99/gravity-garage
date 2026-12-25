/** The helicopter model, with the same handle as a car so the stage and previews can use either. */
import * as T from "three";
import { PAINTS, type Build } from "../game/rules.ts";
import type { CarModel } from "./car.ts";
import { sideDecal } from "./decals.ts";
import { underglow, topperModel } from "./extras.ts";
import { amber, batch, beam, box, cyl, discard, glass, group, gun, ice, loft, mesh, paintMaterial, red, rim, rod, steel, white } from "./kit.ts";
import { rocket } from "./parts.ts";

/** Height of the flight model's reference point above the skids. */
export const HELI_RIDE = 1.25;

export function buildHeli(build: Build): CarModel {
  const paint = paintMaterial(PAINTS[build.paint] ?? PAINTS[0]!);
  const root = new T.Group();
  const model = group(root);
  model.rotation.y = -Math.PI / 2;
  const body = group(model);
  const fixed = group(body);
  const kind = build.heliBody;
  const wide = kind === "humla" ? 1.3 : kind === "drake" ? 0.85 : 1;

  if (kind === "ufo") {
    cyl(fixed, paint, 0, 1.1, 0, 1.15, 2.1, 0.42, "y", 24);
    cyl(fixed, gun, 0, 0.78, 0, 1.7, 0.85, 0.28, "y", 24);
    cyl(fixed, glass, 0, 1.55, 0, 0.45, 0.98, 0.55, "y", 18);
    for (let j = 0; j < 10; j++) cyl(fixed, ice, Math.cos(j * 0.628) * 1.78, 1.02, Math.sin(j * 0.628) * 1.78, 0.12, 0.12, 0.1, "y", 8);
    rod(fixed, gun, [0.9, 1.3, 0], [2.6, 1.35, 0], 0.14);
  } else {
    // Cabin, glazed nose and tail boom.
    loft(fixed, paint, [
      [-1.75, 0.95, 1.25, 0.3 * wide],
      [-1.2, 0.62, 1.75, 0.72 * wide],
      [0.1, 0.55, 2.0, 0.82 * wide],
      [1.0, 0.72, 1.85, 0.6 * wide],
      [1.5, 1.05, 1.55, 0.26],
    ]);
    loft(fixed, glass, [
      [-1.84, 1.02, 1.2, 0.24 * wide],
      [-1.3, 0.98, 1.82, 0.68 * wide],
      [-0.55, 1.2, 2.07, 0.72 * wide],
    ]);
    rod(fixed, paint, [1.3, 1.42, 0], [3.5, 1.62, 0], 0.16);
    box(fixed, paint, 3.45, 2.02, 0, 0.5, 0.95, 0.09, 0.03).rotation.z = -0.3;
    box(fixed, white, 3.1, 1.6, 0, 0.3, 0.07, 1.25, 0.02);
    for (const s of [-1, 1]) {
      mesh(fixed, new T.PlaneGeometry(0.75, 0.48), sideDecal(build.decal), 0.45, 1.24, s * (0.83 * wide)).rotation.y = s < 0 ? Math.PI : 0;
      box(fixed, gun, 0.1, 0.58, s * 0.62 * wide, 1.7, 0.1, 0.16, 0.03);
    }
    if (kind === "drake") {
      // Spines, horns and a jagged jaw.
      for (let j = 0; j < 6; j++) cyl(fixed, amber, -0.2 + j * 0.55, j < 3 ? 2.1 : 1.75, 0, 0.005, 0.13, 0.36, "y", 4);
      for (const s of [-1, 1]) {
        rod(fixed, amber, [-1.1, 1.7, s * 0.35], [-0.65, 2.25, s * 0.6], 0.07);
        for (let j = 0; j < 4; j++) cyl(fixed, white, -1.55 + j * 0.14, 0.86, s * (0.2 + j * 0.09), 0.05, 0.004, 0.18, "y", 4);
      }
    }
    if (kind === "humla") {
      for (const x of [-0.45, 0.35]) box(fixed, gun, x, 1.28, 0, 0.28, 1.5, 2.16, 0.12);
      for (const s of [-1, 1]) rod(fixed, gun, [-1.5, 1.75, s * 0.25], [-1.9, 2.35, s * 0.55], 0.04);
    }
    box(fixed, red, 3.62, 2.45, 0, 0.12, 0.12, 0.1);
  }
  // Skids.
  for (const s of [-1, 1]) {
    rod(fixed, steel, [-1.35, 0.08, s * 0.95], [1.15, 0.08, s * 0.95], 0.085);
    rod(fixed, steel, [-1.35, 0.08, s * 0.95], [-1.65, 0.3, s * 0.95], 0.085);
    for (const x of [-0.7, 0.6]) rod(fixed, gun, [x, 0.08, s * 0.95], [x, 0.72, s * 0.5 * wide], 0.07);
  }
  batch(fixed);

  // The booster hangs under the tail on either side of the boom.
  const rocketPart = group(body);
  const pod = group(rocketPart, 1.45, 0.78, 0);
  pod.scale.setScalar(0.62);
  const b = ["twin", "giant", "triple", "quad", "plasma"].indexOf(build.booster);
  rocket(pod, Math.max(0, b), paint);
  batch(rocketPart);

  if (build.topper !== "none" && kind !== "ufo") {
    const top = group(body, 2.35, 1.6, 0);
    topperModel(top, build.topper, paint);
    batch(top);
  }
  if (build.glow !== "none") underglow(group(body, 0, 0.3, 0), build.glow);

  // Rotors stay separate so they can turn.
  const rotors: { part: T.Group; axis: "y" | "z"; rate: number }[] = [];
  const disc = (parent: T.Object3D, x: number, y: number, radius: number, blades: number) => {
    cyl(parent, gun, x, y - 0.24, 0, 0.09, 0.12, 0.46, "y", 8);
    const hub = group(parent, x, y, 0);
    for (let j = 0; j < blades; j++) {
      const arm = group(hub);
      arm.rotation.y = (j / blades) * Math.PI * 2;
      box(arm, gun, radius / 2, 0, 0, radius, 0.035, 0.2, 0.01);
      box(arm, amber, radius - 0.14, 0.005, 0, 0.28, 0.038, 0.21, 0.01);
    }
    cyl(hub, steel, 0, 0.04, 0, 0.14, 0.18, 0.14, "y", 10);
    batch(hub);
    rotors.push({ part: hub, axis: "y", rate: 1 });
  };
  const top = kind === "ufo" ? 2.2 : 2.5;
  if (build.heliRotor === "tandem") {
    disc(body, -1.15, top, 1.75, 3);
    disc(body, 1.9, top + 0.28, 1.75, 3);
  } else {
    disc(body, 0.05, top, 2.75, build.heliRotor === "kvartett" ? 4 : build.heliRotor === "ring" ? 5 : 2);
    if (build.heliRotor === "ring") {
      rim(group(body, 0.05, top, 0), ice, 0, 0, 0, 2.8, 0.09);
      const hoop = body.children[body.children.length - 1]!;
      hoop.rotation.x = Math.PI / 2;
    }
  }
  if (kind !== "ufo") {
    const tail = group(body, 3.55, 1.68, 0.2);
    for (let j = 0; j < 2; j++) box(tail, steel, 0, 0, 0, 1.05, 0.09, 0.03, 0.008).rotation.z = (j * Math.PI) / 2;
    batch(tail);
    rotors.push({ part: tail, axis: "z", rate: 1.7 });
  }

  const jets: T.Group[] = [];
  const flame = group(model, 2.45, 0.78, 0);
  cyl(flame, ice, 0.45, 0, 0, 0.001, 0.22, 0.9, "x", 12);
  cyl(flame, beam, 0.24, 0, 0, 0.04, 0.17, 0.48, "x", 12);
  flame.visible = false;
  jets.push(flame);

  return {
    root, body, wheels: [], hubs: [], springs: [], jets, rotors, wingPart: group(body), rocketPart, extraPart: null, radius: HELI_RIDE, bodyRest: 0,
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
