/** Vehicle part models from the approved prototype. Model space: nose towards -X. */
import * as T from "three";
import { amber, batch, beam, box, cyl, dark, glass, group, gun, ice, loft, mesh, red, rim, rod, rubber, steel, tread, white } from "./kit.ts";
import { textDecal } from "./decals.ts";

export function wheelModel(p: T.Object3D, type: number, paint: T.Material, glow: T.Material): T.Object3D {
  let q = group(p),
    r = [0.72, 0.87, 0.64, 0.74, 0.76][type]!,
    w = [0.58, 0.7, 0.53, 0.62, 0.5][type]!;
  q.scale.set(r, r, r);
  let d = w / r;
  cyl(q, rubber, 0, 0, 0, 0.936, 0.936, d, "z", 40);
  for (let s of [-1, 1]) {
    rim(q, rubber, 0, 0, s * (d / 2 - 0.078), 0.818, 0.133);
    cyl(q, gun, 0, 0, (s * d) / 2, 0.695, 0.695, 0.08, "z", 32);
    rim(q, dark, 0, 0, s * (d / 2 + 0.033), 0.63, 0.068);
  }
  for (let j = 0; j < (type === 1 ? 18 : 28); j++) {
    let a = (j * (Math.PI * 2)) / (type === 1 ? 18 : 28);
    for (let s of [-1, 1]) {
      let block = group(q);
      block.rotation.z = a + s * 0.023;
      let t = box(
        block,
        tread,
        0,
        0.938,
        s * d * 0.24,
        type === 1 ? 0.259 : 0.167,
        type === 2 ? 0.045 : 0.115,
        d * 0.47,
        0.019,
      );
      t.rotation.y = s * (type === 2 ? 0 : 0.24);
    }
  }
  let z = d / 2 + 0.065;
  cyl(q, dark, 0, 0, z, 0.598, 0.598, 0.07, "z", 32);
  rim(q, steel, 0, 0, z + 0.045, 0.576, 0.018);
  rim(q, glow, 0, 0, z + 0.052, 0.524, 0.028);
  for (let j = 0; j < 7; j++) {
    let g = group(q);
    g.rotation.z = (j * (Math.PI * 2)) / 7;
    box(g, gun, 0, 0.32, z + 0.067, 0.139, 0.392, 0.1, 0.026).rotation.z =
      -0.29;
    box(g, steel, -0.038, 0.329, z + 0.122, 0.033, 0.297, 0.008).rotation.z =
      -0.29;
    cyl(g, steel, 0, 0.637, z + 0.035, 0.021, 0.021, 0.035, "z", 6);
  }
  cyl(q, paint, 0, 0, z + 0.096, 0.247, 0.247, 0.12, "z", 7);
  cyl(q, dark, 0, 0, z + 0.167, 0.183, 0.183, 0.07, "z", 7);
  cyl(q, steel, 0, 0, z + 0.218, 0.104, 0.104, 0.045, "z", 6);
  cyl(q, glow, 0, 0, z + 0.247, 0.056, 0.056, 0.03, "z", 6);
  // Studs for the ice wheel.
  if (type === 3)
    for (let j = 0; j < 14; j++)
      for (const s of [-1, 1]) {
        const g = group(q);
        g.rotation.z = (j * Math.PI * 2) / 14 + (s > 0 ? 0.22 : 0);
        cyl(g, steel, 0, 1.03, s * d * 0.22, 0.012, 0.055, 0.16, "y", 6);
      }
  // A glowing fan for the turbine wheel.
  if (type === 4) {
    for (let j = 0; j < 9; j++) {
      const g = group(q);
      g.rotation.z = (j * Math.PI * 2) / 9;
      box(g, steel, 0.09, 0.4, z + 0.21, 0.13, 0.44, 0.025).rotation.z = -0.55;
    }
    rim(q, glow, 0, 0, z + 0.2, 0.7, 0.045);
    cyl(q, glow, 0, 0, z + 0.29, 0.13, 0.13, 0.05, "z", 12);
  }
  return batch(q);
}
export function shell(p: T.Object3D, type: number, paint: T.Material, num: T.Material): void {
  loft(p, dark, [
    [-2.65, 0.42, 0.67, 0.67],
    [-1.95, 0.28, 0.96, 0.89],
    [0.9, 0.26, 1.1, 0.97],
    [2.37, 0.46, 0.99, 0.73],
  ]);
  loft(p, paint, [
    [-2.62, 0.65, 0.82, 0.71],
    [-2.04, 0.59, 1.05, 0.86],
    [-0.91, 0.54, 1.2, 0.9],
    [0.87, 0.59, 1.22, 1],
    [1.84, 0.85, 1.27, 0.83],
    [2.17, 0.92, 1.12, 0.7],
  ]);
  loft(p, glass, [
    [-1.21, 1.1, 1.16, 0.77],
    [-0.38, 1.18, 1.81, 0.765, 0.535],
    [0.43, 1.19, 1.87, 0.735, 0.517],
    [1.06, 1.14, 1.27, 0.71],
  ]);
  loft(p, paint, [
    [-0.48, 1.76, 1.82, 0.57],
    [-0.12, 1.79, 1.931, 0.624],
    [0.54, 1.8, 1.935, 0.58],
    [0.87, 1.48, 1.57, 0.62],
  ]);
  for (let s of [-1, 1]) {
    rod(p, gun, [-1.19, 1.15, 0.77 * s], [-0.41, 1.79, 0.55 * s], 0.052);
    rod(p, paint, [0.75, 1.14, 0.79 * s], [0.44, 1.855, 0.56 * s], 0.089);
    rod(p, gun, [-0.6, 0.41, 1 * s], [0.6, 0.41, 1 * s], 0.099);
    box(p, gun, 0, 0.53, 0.994 * s, 1.72, 0.18, 0.23, 0.04);
    box(p, ice, -0.08, 0.56, 1.115 * s, 1.16, 0.039, 0.015);
    box(
      p,
      white,
      0.05,
      0.937,
      s * 1.003,
      1.36,
      0.546,
      0.118,
      0.074,
    ).rotation.z = 0.055;
    mesh(
      p,
      new T.PlaneGeometry(0.61, 0.39),
      num,
      -0.03,
      0.944,
      1.068 * s,
    ).rotation.y = s < 0 ? Math.PI : 0;
    box(p, dark, 0.676, 0.988, 1.067 * s, 0.19, 0.56, 0.034).rotation.z = -0.33;
    for (let i = 0; i < 3; i++)
      box(
        p,
        gun,
        0.484 + i * 0.085,
        0.92,
        s * 1.075,
        0.04,
        0.32,
        0.022,
      ).rotation.z = -0.33;
    box(p, dark, -2.61, 0.737, s * 0.478, 0.138, 0.235, 0.55, 0.055);
    box(p, ice, -2.686, 0.764, s * 0.47, 0.032, 0.124, 0.476, 0.016);
    box(p, beam, -2.708, 0.771, s * 0.47, 0.016, 0.056, 0.45);
    box(p, gun, -2.605, 0.411, s * 0.51, 0.32, 0.159, 0.59, 0.036);
    box(p, paint, -2.657, 0.448, s * 0.55, 0.319, 0.08, 0.54, 0.02);
    box(p, red, 2.377, 0.811, s * 0.52, 0.07, 0.131, 0.36, 0.02);
    box(p, gun, -0.687, 1.298, 0.93 * s, 0.26, 0.117, 0.18, 0.035);
    for (let x of [-1.66, 1.59]) {
      for (let yy of [0.4, 0.64])
        for (let dir of [-1, 1])
          rod(
            p,
            steel,
            [x + 0.38 * dir, yy, 0.66 * s],
            [x, 0.63, 1.32 * s],
            0.048,
          );
      box(p, paint, x, 1.22, 0.93 * s, 0.84, 0.13, 0.29, 0.05);
    }
  }
  box(p, gun, -2.47, 0.473, 0, 0.33, 0.213, 1.558, 0.062);
  box(p, dark, -2.657, 0.714, 0, 0.024, 0.216, 0.44);
  for (let i = -1; i < 2; i++)
    box(p, steel, -2.674, 0.714 + 0.043 * i, 0, 0.018, 0.012, 0.346);
  for (let s of [-1, 1]) {
    let o = box(p, dark, -1.563, 1.121, 0.222 * s, 0.965, 0.017, 0.127);
    o.rotation.z = 0.132;
    box(p, dark, -2.324, 0.94, 0.222 * s, 0.607, 0.018, 0.127).rotation.z =
      0.377;
    box(p, dark, 0.13, 1.938, s * 0.213, 0.8, 0.025, 0.121);
  }
  if (type === 1) {
    for (let s of [-1, 1]) {
      box(p, gun, 0.02, 1.197, s * 1.095, 1.78, 0.197, 0.16, 0.03);
      box(p, steel, -2.809, 0.55, s * 0.588, 0.197, 0.46, 0.1, 0.039);
    }
    box(p, gun, -2.854, 0.44, 0, 0.117, 0.13, 1.92);
    for (let j = -2; j <= 2; j++)
      box(p, beam, 0.06, 2.019, j * 0.177, 0.16, 0.12, 0.143, 0.025);
  }
  shellDetails(p, type, paint);
  if (type === 2) {
    loft(p, paint, [
      [-3.13, 0.37, 0.45, 0.37],
      [-2.56, 0.36, 0.68, 0.43],
    ]);
    for (let s of [-1, 1])
      box(p, white, -2.7, 0.35, 0.74 * s, 0.39, 0.066, 0.829).rotation.y =
        0.26 * s;
  }
}
function shellDetails(p: T.Object3D, type: number, paint: T.Material): void {
  if (type === 3) {
    // Shark: a tall tail fin and a row of teeth under the nose.
    loft(p, paint, [
      [0.9, 1.5, 1.6, 0.04],
      [1.75, 1.5, 2.55, 0.035],
      [2.2, 1.2, 2.2, 0.03],
    ]);
    for (let j = -4; j <= 4; j++) cyl(p, white, -2.73, 0.54, j * 0.17, 0.065, 0.004, 0.2, "y", 4).rotation.x = Math.PI;
    for (const s of [-1, 1]) box(p, red, -2.62, 0.93, s * 0.62, 0.1, 0.09, 0.12, 0.02);
  }
  if (type === 4) {
    // Armour: side plates, rivets, a ram and a roof rail.
    for (const s of [-1, 1]) {
      box(p, gun, 0.05, 0.86, s * 1.13, 2.5, 0.66, 0.12, 0.03);
      for (let j = 0; j < 7; j++) cyl(p, steel, -1.05 + j * 0.37, 1.1, s * 1.2, 0.05, 0.05, 0.04, "z", 6);
      rod(p, steel, [-0.45, 2.04, 0.5 * s], [0.75, 2.04, 0.5 * s], 0.05);
    }
    box(p, gun, -2.9, 0.68, 0, 0.3, 0.55, 2.1, 0.05);
    for (let j = -3; j <= 3; j++) box(p, amber, -3.07, 0.68, j * 0.3, 0.03, 0.5, 0.11).rotation.x = 0.5;
  }
}
export function engine(p: T.Object3D, k: number, paint: T.Material): void {
  if (k === 4) {
    // Fusion core: a glowing drum in rings.
    box(p, gun, 0, -0.18, 0, 1.1, 0.22, 1.05, 0.06);
    cyl(p, white, 0, 0.18, 0, 0.3, 0.3, 1, "z", 16);
    cyl(p, ice, 0, 0.18, 0, 0.33, 0.33, 0.34, "z", 16);
    cyl(p, beam, 0, 0.18, 0, 0.37, 0.37, 0.08, "z", 16);
    for (const z of [-0.42, -0.22, 0.22, 0.42]) cyl(p, steel, 0, 0.18, z, 0.38, 0.38, 0.07, "z", 16);
    for (const s of [-1, 1]) rod(p, paint, [-0.45, -0.1, 0.4 * s], [0.45, 0.45, 0.4 * s], 0.07);
    return;
  }
  box(p, gun, 0, 0, 0, 1.05, 0.57, 1.03, 0.07);
  for (let s of [-1, 1]) {
    let v = group(p, 0, 0.23, s * 0.333);
    v.rotation.x = s * 0.38;
    box(v, k === 2 ? white : paint, 0, 0.08, 0, 1.13, 0.26, 0.371, 0.05);
    for (let j = 0; j < k + 3; j++) {
      let x = -0.394 + (j * 0.8) / (k + 2);
      cyl(v, steel, x, 0.28, 0, 0.088, 0.088, 0.22);
      cyl(v, k === 2 ? ice : dark, x, 0.399, 0, 0.067, 0.067, 0.021);
      rod(v, steel, [x, 0.19, 0.15 * s], [x, -0.15, 0.4 * s], 0.063);
    }
  }
  for (let i = 0; i < 4; i++)
    box(
      p,
      k === 2 ? ice : steel,
      0.49,
      0.15 - i * 0.111,
      0,
      0.128,
      0.057,
      0.66,
    );
}
export function rocket(p: T.Object3D, k: number, paint: T.Material, covers = true): void {
  const r = [0.317, 0.48, 0.256, 0.22, 0.38][k]!;
  const count = [2, 1, 3, 4, 2][k]!;
  for (let i = 0; i < count; i++) {
    let g = group(p, 0, 0, (i - (count - 1) / 2) * [1.42, 0, 0.8, 0.56, 1.42][k]!);
    g.scale.set(1, r / 0.317, r / 0.317);
    for (let [x, l, a, b, m] of [
      [-0.87, 0.33, 0.25, 0.082, gun],
      [-0.61, 0.23, 0.33, 0.251, white],
      [-0.18, 0.69, 0.335, 0.335, paint],
      [0.24, 0.23, 0.357, 0.342, gun],
      [0.4, 0.15, 0.291, 0.291, steel],
      [0.58, 0.3, 0.377, 0.26, gun],
      [0.737, 0.066, 0.38, 0.38, steel],
      [0.781, 0.034, 0.315, 0.315, dark],
      [0.799, 0.023, 0.264, 0.264, ice],
      [0.818, 0.025, 0.19, 0.19, beam],
    ] as [number, number, number, number, T.Material][])
      // A lost cover strips the painted sleeve from the first nozzle.
      if (covers || i > 0 || m !== paint) cyl(g, m, x, 0, 0, a, b, l, "x", 16);
    for (let j = 0; j < 8; j++) {
      let h = group(g);
      h.rotation.x = ((Math.PI * 2) * j) / 8;
      box(h, gun, -0.203, 0.33, 0, 0.28, 0.041, 0.087);
      box(h, ice, 0.245, 0.355, 0, 0.15, 0.02, 0.073);
    }
    for (let x of [-0.47, 0.06])
      cyl(g, dark, x, 0, 0, 0.348, 0.348, 0.063, "x", 16);
    // Plasma coils.
    if (k === 4) for (let j = 0; j < 4; j++) cyl(g, ice, -0.4 + j * 0.2, 0, 0, 0.385, 0.385, 0.045, "x", 16);
  }
}
export function wing(p: T.Object3D, k: number, paint: T.Material): void {
  if (k === 2) return;
  if (k === 4) {
    // Rocket fins: two swept blades instead of a plank.
    for (const s of [-1, 1]) {
      box(p, gun, -0.09, -0.29, s * 0.488, 0.146, 0.75, 0.093).rotation.z = -0.32;
      const fin = group(p, 0.18, 0.18, s * 0.62);
      fin.rotation.x = s * 0.42;
      box(fin, paint, 0, 0.22, 0, 0.62, 0.7, 0.07, 0.03).rotation.z = -0.55;
      box(fin, ice, 0.17, 0.52, 0, 0.42, 0.06, 0.09, 0.02);
    }
    return;
  }
  if (k === 3) {
    // Double wing: a second blade above the first.
    box(p, paint, 0.14, 0.42, 0, 0.5, 0.09, 3.1, 0.03).rotation.z = 0.2;
    for (const s of [-1, 1]) {
      box(p, gun, 0.08, 0.2, s * 1.2, 0.12, 0.45, 0.07);
      box(p, white, 0.16, 0.34, s * 1.58, 0.7, 0.55, 0.06, 0.02).rotation.z = 0.16;
    }
  }
  let w = k === 1 || k === 3 ? 1.67 : 1.28;
  for (let s of [-1, 1]) {
    box(p, gun, -0.09, -0.29, s * 0.488, 0.146, 0.75, 0.093).rotation.z = -0.32;
    box(p, paint, 0.02, 0.066, s * w, 0.669, 0.317, 0.082, 0.038).rotation.z =
      0.16;
  }
  box(p, dark, 0, 0, 0, 0.542, 0.115, w * 2, 0.035).rotation.z = 0.16;
  box(p, white, 0.237, 0.044, 0, 0.111, 0.084, w * 2);
  mesh(p, new T.PlaneGeometry(1.37, 0.306), textDecal("VOLT   ///", "#fff", 650, 152), 0.006, 0.071, 0).rotation.set(
    0,
    Math.PI / 2,
    Math.PI / 2,
    "ZYX",
  );
  if (k === 1) box(p, paint, 0.075, 0.187, 0, 0.45, 0.09, w * 2, 0.027);
}
