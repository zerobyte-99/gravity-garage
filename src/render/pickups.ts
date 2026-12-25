/** Crystals, the hidden cog wheel and crates: three clearly different silhouettes. */
import * as T from "three";
import { batch, box, cyl, dark, group, ice, lime, rim, std, white } from "./kit.ts";

const gemMaterial = std(0x13edff, 0.25, 0.16);
gemMaterial.emissive.set(0x00758c);
const gold = std(0xffc53d, 0.75, 0.24);
gold.emissive.set(0x6a4300);
const crateMaterial = std(0xff5114);

export function gemModel(parent: T.Object3D): { root: T.Group; core: T.Mesh; ring: T.Mesh } {
  const root = group(parent);
  const core = new T.Mesh(new T.OctahedronGeometry(1.07), gemMaterial);
  root.add(core);
  return { root, core, ring: rim(root, ice, 0, 0, 0, 1.22, 0.058) };
}

export function crateModel(parent: T.Object3D): T.Group {
  const g = group(parent);
  box(g, crateMaterial, 0, 0, 0, 2.5, 2.5, 2.5, 0.14);
  for (const n of [-1, 1]) {
    box(g, dark, 0, n * 0.95, 1.26, 2.42, 0.21, 0.08);
    box(g, white, 0, 0, 1.29, 2.05, 0.21, 0.09).rotation.z = n * 0.75;
  }
  batch(g);
  return g;
}

/** Golden wheel with eight teeth and a bevelled hub. */
export function gearModel(parent: T.Object3D): T.Group {
  const g = group(parent);
  cyl(g, gold, 0, 0, 0, 0.78, 0.78, 0.34, "z", 32);
  for (let i = 0; i < 8; i++) {
    const tooth = group(g);
    tooth.rotation.z = (i * Math.PI) / 4;
    box(tooth, gold, 0, 0.92, 0, 0.36, 0.34, 0.32, 0.05);
  }
  cyl(g, dark, 0, 0, 0, 0.46, 0.46, 0.38, "z", 24);
  cyl(g, gold, 0, 0, 0, 0.22, 0.34, 0.48, "z", 8);
  rim(g, lime, 0, 0, 0, 1.22, 0.035);
  batch(g);
  return g;
}
