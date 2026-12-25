/** Geometry helpers and shared materials, taken from the approved prototype. */
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Vec3 = [number, number, number];
export const std = (color: number | string, metalness = 0.31, roughness = 0.38) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
export const plain = (color: number | string) => new T.MeshBasicMaterial({ color });

export const rubber = std(0x161b29, 0.02, 0.72),
  tread = std(0x252a36, 0.09, 0.58),
  dark = std(0x0e1422),
  gun = std(0x303d52, 0.5),
  steel = std(0x93abc4, 0.54, 0.32),
  white = std(0xeff4f9, 0.19),
  glass = std(0x0a2441, 0.49, 0.18),
  ice = plain(0x51faff),
  beam = plain(0xfaffff),
  red = plain(0xff2444),
  amber = plain(0xffb52e),
  lime = plain(0xccff21);

glass.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
vec3 r = reflect(-normalize(vViewPosition), normal);
float horizon = smoothstep(-0.15,0.07,r.y);
vec3 skyColor=mix(vec3(.025,.12,.23),vec3(.001,.012,.046),smoothstep(.05,.8,r.y));
outgoingLight+=horizon*skyColor+vec3(.14,.25,.33)*smoothstep(.982,.99,cos(r.y*10.+r.x*2.9))*horizon*.24;
#include <opaque_fragment>
`,
  );
};

const cache = new Map<string, T.Material>();
function cached<M extends T.Material>(key: string, make: () => M): M {
  let m = cache.get(key) as M | undefined;
  if (!m) cache.set(key, (m = make()));
  return m;
}
export const paintMaterial = (color: string) => cached("paint" + color, () => std(color, 0.22, 0.29));
export const glowMaterial = (color: string) => cached("glow" + color, () => plain(color));

export function group(parent: T.Object3D, x = 0, y = 0, z = 0): T.Group {
  const o = new T.Group();
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
export function mesh(p: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0): T.Mesh {
  const obj = new T.Mesh(g, m);
  obj.position.set(x, y, z);
  p.add(obj);
  return obj;
}
export function box(p: T.Object3D, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0): T.Mesh {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), m, x, y, z);
}
export function cyl(p: T.Object3D, m: T.Material, x: number, y: number, z: number, rt: number, rb: number, h: number, axis: "x" | "y" | "z" = "y", n = 24): T.Mesh {
  const obj = mesh(p, new T.CylinderGeometry(rt, rb, h, n), m, x, y, z);
  if (axis === "x") obj.rotation.z = -Math.PI / 2;
  if (axis === "z") obj.rotation.x = Math.PI / 2;
  return obj;
}
export function rod(p: T.Object3D, m: T.Material, a: Vec3, b: Vec3, r: number, n = 10): T.Mesh {
  const start = new T.Vector3(...a),
    end = new T.Vector3(...b),
    v = end.clone().sub(start),
    mid = start.lerp(end, 0.5),
    obj = cyl(p, m, mid.x, mid.y, mid.z, r, r, v.length(), "y", n);
  obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  return obj;
}
export function rim(p: T.Object3D, m: T.Material, x: number, y: number, z: number, r: number, w: number): T.Mesh {
  return mesh(p, new T.TorusGeometry(r, w, 7, 44), m, x, y, z);
}
export function loft(p: T.Object3D, m: T.Material, points: number[][]): T.Mesh {
  const pos: number[] = [];
  const rows = points.map((q) => {
    const [x, b, t, w] = q as [number, number, number, number];
    const u = q[4] ?? w * 0.83;
    return [
      [x, b, -w * 0.86],
      [x, b, w * 0.86],
      [x, b + (t - b) * 0.22, w],
      [x, b + (t - b) * 0.72, w],
      [x, t, u],
      [x, t, -u],
      [x, b + (t - b) * 0.72, -w],
      [x, b + (t - b) * 0.22, -w],
    ];
  });
  for (let n = 1; n < rows.length; n++) {
    const a = rows[n - 1]!,
      b = rows[n]!;
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      pos.push(...a[i]!, ...b[i]!, ...b[j]!, ...a[i]!, ...b[j]!, ...a[j]!);
    }
  }
  for (let i = 1; i < 7; i++) {
    const a = rows[0]!,
      b = rows[rows.length - 1]!;
    pos.push(...a[0]!, ...a[i]!, ...a[i + 1]!, ...b[0]!, ...b[i + 1]!, ...b[i]!);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length * 2) / 3), 2));
  g.computeVertexNormals();
  return mesh(p, g, m);
}
/** Merges all meshes below parent into one mesh per material. */
export function batch(parent: T.Object3D): T.Object3D {
  const map = new Map<T.Material, T.BufferGeometry[]>();
  parent.updateWorldMatrix(true, true);
  const inv = parent.matrixWorld.clone().invert();
  parent.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as T.BufferGeometry;
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const list = map.get(o.material as T.Material) ?? [];
    list.push(g);
    map.set(o.material as T.Material, list);
    o.geometry.dispose();
  });
  parent.clear();
  map.forEach((list, m) => {
    mesh(parent, mergeGeometries(list), m);
    list.forEach((g) => g.dispose());
  });
  return parent;
}
export function discard(g: T.Object3D): void {
  g.traverse((o) => (o as T.Mesh).geometry?.dispose());
  g.clear();
}
export function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function lights(scene: T.Scene): { hemi: T.HemisphereLight; key: T.DirectionalLight; rim: T.DirectionalLight } {
  const hemi = new T.HemisphereLight(0xd9ecff, 0xaabddc, 1.66);
  scene.add(hemi);
  const list = (
    [
      [-5, 8, 4, 0xffebd8, 2.38],
      [4, 4, -5, 0xa7ddff, 3.8],
      [3, 1, 5, 0x829fff, 0.65],
    ] as const
  ).map(([x, y, z, c, k]) => {
    const o = new T.DirectionalLight(c, k);
    o.position.set(x, y, z);
    scene.add(o);
    return o;
  });
  return { hemi, key: list[0]!, rim: list[1]! };
}
let shadowMaterial: T.MeshBasicMaterial | null = null;
/** Soft contact shadow. */
export function shade(p: T.Object3D, x: number, z: number, w: number, d: number, y = 0.015): T.Mesh {
  shadowMaterial ??= new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, "#00020afa");
      g.addColorStop(0.55, "#010614ca");
      g.addColorStop(1, "#00030c00");
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    }),
  });
  const o = mesh(p, new T.PlaneGeometry(w, d), shadowMaterial, x, y, z);
  o.rotation.x = -Math.PI / 2;
  return o;
}
