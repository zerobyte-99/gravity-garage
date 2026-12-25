/** The three accessories. Built around their own centre, at most 0.85 x 0.38 x 0.56 m (nose -X). */
import * as T from "three";
import { box, cyl, dark, group, gun, ice, rod, steel, white, std } from "./kit.ts";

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
