/** The garage turntable from the approved prototype. */
import * as T from "three";
import { amber, batch, box, cyl, dark, group, gun, ice, mesh, plain, shade, std, steel } from "./kit.ts";

const plate = std(0x2b405e, 0.47, 0.44),
  floor = std(0x18283d, 0.39, 0.62),
  lblue = plain(0x269dd9);
export function buildPlatform(garage: T.Object3D): void {
  const base = group(garage);
  cyl(base, floor, 0, -0.55, 0, 6.9, 7.1, 0.67, "y", 80);
  cyl(base, gun, 0, -0.171, 0, 4.355, 4.58, 0.279, "y", 80);
  cyl(base, plate, 0, -0.077, 0, 3.98, 3.98, 0.151, "y", 80);
  function ring(r: number, w: number, m: T.Material, y = 0.003, start = 0, len = Math.PI * 2) {
    let o = mesh(
      base,
      new T.RingGeometry(r, r + w, Math.ceil(len * 30), 1, start, len),
      m,
      0,
      y,
      0,
    );
    o.rotation.x = -Math.PI / 2;
  }
  ring(3.28, 0.018, steel);
  ring(3.52, 0.07, dark);
  ring(3.89, 0.058, ice);
  ring(4.14, 0.033, lblue, -0.029);
  ring(4.24, 0.079, dark, -0.029);
  for (let i = 0; i < 32; i++) {
    let a = ((Math.PI * 2) * i) / 32,
      g = group(base);
    g.rotation.y = a;
    ring(3.547, 0.023, i % 4 ? steel : ice, 0.007, a, 0.175);
    if (i % 4 === 0) ring(3.682, 0.095, ice, 0.005, a, 0.35);
    box(g, dark, 3.61, 0.002, 0, 0.72, 0.01, 0.032);
    box(g, gun, 2.13, 0.001, 0, 2.29, 0.005, 0.012);
    box(g, steel, 4.042, -0.03, 0, 0.117, 0.012, 0.038);
    box(g, dark, 5.64, -0.209, 0, 2.4, 0.019, 0.041);
    if (i % 4 === 0) {
      box(g, gun, 6.4, -0.13, 0, 0.84, 0.27, 1.43, 0.069);
      box(g, ice, 5.97, -0.061, 0, 0.043, 0.071, 1.033);
      for (let n = 0; n < 6; n++)
        box(
          g,
          amber,
          5.51,
          -0.196,
          n * 0.131 - 0.361,
          0.42,
          0.015,
          0.073,
        ).rotation.y = -0.42;
    }
    if (i % 2 === 0) {
      box(g, dark, 3.749, 0.007, 0, 0.136, 0.021, 0.185);
      box(g, steel, 3.749, 0.022, 0, 0.07, 0.009, 0.093);
    }
  }
  batch(base);
  shade(garage, 0, 0, 7.3, 4.95);
  for (const s of [-1, 1])
    for (const x of [-1.66, 1.59]) shade(garage, x, s * 1.41, 2.04, 1.548, 0.024);
}

