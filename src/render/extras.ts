/** The three accessories. Built around their own centre, at most 0.85 x 0.38 x 0.56 m (nose -X). */
import * as T from "three";
import { amber, box, cyl, dark, group, gun, ice, lime, loft, plain, red, rod, steel, white, std } from "./kit.ts";

const cellBlue = std(0x1d6fd6, 0.3, 0.3);
export function extraModel(p: T.Object3D, id: string, front: boolean): void {
  const g = group(p);
  if (id === "trim") {
    for (let i = 0; i < 3; i++) box(g, steel, 0, i * 0.085 - 0.06, 0, 0.62 - i * 0.04, 0.075, 0.54 - i * 0.04, 0.02);
    for (const x of [-0.17, 0.17]) box(g, dark, x, 0.03, 0, 0.08, 0.29, 0.56, 0.01);
  } else if (id === "cell") {
    box(g, cellBlue, 0, 0, 0, 0.66, 0.26, 0.5, 0.07);
    for (let i = -1; i < 2; i++) box(g, ice, i * 0.17, 0.14, 0, 0.1, 0.035, 0.34, 0.012);
    for (const x of [-0.37, 0.37]) cyl(g, white, x, 0, 0, 0.11, 0.11, 0.09, "x", 14);
  } else {
    const out = front ? -1 : 1;
    for (const y of [-0.1, 0.13]) {
      rod(g, steel, [out * 0.14, y, -0.82], [out * 0.14, y, 0.82], 0.065);
      for (const z of [-0.82, 0.82]) rod(g, steel, [out * 0.14, y, z], [-out * 0.12, y, z * 1.16], 0.065);
    }
    for (const z of [-0.55, 0.55]) {
      rod(g, gun, [out * 0.14, -0.1, z], [out * 0.14, 0.13, z], 0.055);
      rod(g, gun, [out * 0.14, 0.02, z], [-out * 0.34, 0.02, z], 0.07);
    }
  }
}

/** Roof ornaments, built upwards from the roof. Model space: nose towards -X. */
export function topperModel(p: T.Object3D, id: string, paint: T.Material): void {
  if (id === "flagga") {
    rod(p, steel, [0.3, 0, 0], [0.45, 1.15, 0], 0.035);
    box(p, lime, 0.78, 0.98, 0, 0.66, 0.34, 0.025, 0.01);
    box(p, gun, 0.78, 0.98, 0, 0.22, 0.345, 0.03);
  } else if (id === "antenn") {
    rod(p, steel, [0.2, 0, 0], [0.42, 1.25, 0], 0.025);
    cyl(p, red, 0.42, 1.34, 0, 0.13, 0.13, 0.2, "y", 8);
    cyl(p, gun, 0.2, 0.04, 0, 0.12, 0.16, 0.1, "y", 8);
  } else if (id === "fena") {
    loft(p, paint, [
      [-0.3, -0.02, 0.06, 0.05],
      [0.35, -0.02, 0.6, 0.04],
      [0.6, -0.02, 0.52, 0.02],
    ]);
  } else if (id === "blaljus") {
    box(p, gun, 0, 0.06, 0, 0.3, 0.1, 0.9, 0.03);
    box(p, ice, 0, 0.18, -0.24, 0.24, 0.17, 0.38, 0.06);
    box(p, red, 0, 0.18, 0.24, 0.24, 0.17, 0.38, 0.06);
  } else if (id === "krona") {
    cyl(p, amber, 0.05, 0.14, 0, 0.42, 0.38, 0.22, "y", 10);
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * Math.PI * 2;
      cyl(p, amber, 0.05 + Math.cos(a) * 0.34, 0.42, Math.sin(a) * 0.34, 0.01, 0.11, 0.34, "y", 6);
      cyl(p, red, 0.05 + Math.cos(a) * 0.34, 0.62, Math.sin(a) * 0.34, 0.05, 0.05, 0.08, "y", 6);
    }
  } else if (id === "pokal") {
    cyl(p, amber, 0.05, 0.06, 0, 0.2, 0.26, 0.12, "y", 10);
    cyl(p, amber, 0.05, 0.22, 0, 0.06, 0.06, 0.24, "y", 8);
    cyl(p, amber, 0.05, 0.56, 0, 0.36, 0.14, 0.44, "y", 14);
    for (const s of [-1, 1]) rod(p, amber, [0.05, 0.7, s * 0.34], [0.05, 0.45, s * 0.5], 0.045);
  } else if (id === "raket") {
    rod(p, steel, [0.1, 0, 0], [0.1, 0.22, 0], 0.05);
    cyl(p, white, 0.1, 0.62, 0, 0.19, 0.19, 0.82, "y", 12);
    cyl(p, red, 0.1, 1.2, 0, 0.005, 0.19, 0.34, "y", 12);
    for (const s of [-1, 1]) box(p, red, 0.1, 0.33, s * 0.25, 0.08, 0.32, 0.2, 0.01);
    cyl(p, ice, 0.1, 0.75, 0, 0.2, 0.2, 0.1, "y", 12);
  } else if (id === "propeller") {
    rod(p, steel, [0.1, 0, 0], [0.1, 0.5, 0], 0.06);
    cyl(p, red, 0.1, 0.56, 0, 0.11, 0.14, 0.14, "y", 10);
    for (let j = 0; j < 3; j++) {
      const blade = group(p, 0.1, 0.56, 0);
      blade.rotation.y = (j / 3) * Math.PI * 2;
      box(blade, lime, 0.48, 0, 0, 0.8, 0.03, 0.18, 0.012);
    }
  }
}
/** A coloured light on the road under the car. */
export function underglow(p: T.Object3D, color: string): void {
  const light = plain(Number.parseInt(color.slice(1), 16));
  for (const s of [-1, 1]) box(p, light, 0, 0.02, s * 0.93, 3.4, 0.02, 0.1);
  for (const x of [-1.9, 1.9]) box(p, light, x, 0.02, 0, 0.1, 0.02, 1.5);
  // A soft pool of light on the ground, seen through.
  const pool = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending });
  box(p, pool, 0, 0.005, 0, 4.4, 0.01, 2.3);
}
