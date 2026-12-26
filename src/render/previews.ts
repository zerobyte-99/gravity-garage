/** Thumbnails rendered from the real 3D parts and cars, with one camera per category. */
import * as T from "three";
import { defaultBuild, type Build, type Group } from "../game/rules.ts";
import { OPTIONS, PAINTS } from "../game/rules.ts";
import { buildCar } from "./car.ts";
import { extraModel } from "./extras.ts";
import { discard, group, lights, paintMaterial, ice } from "./kit.ts";
import { engine, rocket, shell, wheelModel, wing } from "./parts.ts";
import { sideDecal } from "./decals.ts";

const cache = new Map<string, string>();
let renderer: T.WebGLRenderer | null = null;

function shoot(key: string, width: number, height: number, from: [number, number, number], make: (p: T.Group) => (() => void) | void): string {
  const hit = cache.get(key);
  if (hit) return hit;
  renderer ??= new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const scene = new T.Scene();
  lights(scene);
  const asset = group(scene);
  const done = make(asset);
  const camera = new T.OrthographicCamera(-width / height, width / height, 1, -1, 0.1, 90);
  asset.position.sub(new T.Box3().setFromObject(asset).getCenter(new T.Vector3()));
  camera.position.set(...from);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  asset.updateMatrixWorld(true);
  // Fit the true silhouette with 7 % margin.
  const fit = new T.Box3();
  const point = new T.Vector3();
  asset.traverse((o) => {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh || !o.visible || (o.parent && !o.parent.visible)) return;
    const position = mesh.geometry.attributes.position!;
    const m = camera.matrixWorldInverse.clone().multiply(o.matrixWorld);
    for (let j = 0; j < position.count; j++) fit.expandByPoint(point.fromBufferAttribute(position, j).applyMatrix4(m));
  });
  const size = fit.getSize(new T.Vector3());
  const center = fit.getCenter(new T.Vector3());
  camera.zoom = 0.93 * Math.min((2 * width) / height / size.x, 2 / size.y);
  camera.translateX(center.x);
  camera.translateY(center.y);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  if (done) done();
  else discard(asset);
  cache.set(key, url);
  return url;
}

export function partPreview(groupName: Group, id: string, paint: number): string {
  if (groupName === "heliRotor") {
    // Only the blades, so that the rotor card does not look like the body card.
    return shoot(`rotor-${id}`, 266, 152, [-4, 5, 6], (p) => {
      const car = buildCar({ ...defaultBuild(), vehicle: "heli", heliRotor: id, paint });
      const rotors = car.rotors!.filter((r) => r.axis === "y");
      car.root.updateMatrixWorld(true);
      for (const r of rotors) {
        r.part.rotation.y = 0.6;
        p.add(r.part);
      }
      return () => {
        for (const r of rotors) r.part.removeFromParent();
        discard(p);
        car.dispose();
      };
    });
  }
  if (groupName === "planeWing") {
    return shoot(`planewing-${id}-${paint}`, 266, 152, [-4, 6, 6], (p) => {
      const car = buildCar({ ...defaultBuild(), vehicle: "plane", planeWing: id, paint });
      p.add(car.wingPart);
      return () => {
        car.wingPart.removeFromParent();
        discard(p);
        car.dispose();
      };
    });
  }
  if (groupName === "heliBody" || groupName === "planeBody") {
    const look: Build = { ...defaultBuild(), vehicle: groupName === "heliBody" ? "heli" : "plane", paint, [groupName]: id };
    return carPreview(look);
  }
  const k = OPTIONS[groupName].findIndex((p) => p.id === id);
  const material = paintMaterial(PAINTS[paint] ?? PAINTS[0]!);
  const type = groupName === "wing" && k === 2 ? 0 : k;
  const from: [number, number, number] = [groupName === "booster" ? 6 : -5, 3.9, groupName === "wing" ? 4 : 8];
  return shoot(`${groupName}-${type}-${paint}`, 266, 152, from, (p) => {
    if (groupName === "chassis") shell(p, type, material, sideDecal("07"));
    else if (groupName === "wheels") wheelModel(p, type, material, ice);
    else if (groupName === "engine") engine(p, type, material);
    else if (groupName === "booster") rocket(p, type, material);
    else wing(p, type, material);
  });
}

export function extraPreview(id: string): string {
  return shoot("extra-" + id, 266, 152, [-5, 3.9, 6], (p) => extraModel(p, id, true));
}

export function carPreview(build: Build = defaultBuild()): string {
  const { name: _name, ...look } = build;
  return shoot("car" + JSON.stringify(look), 512, 288, [-7, 3.9, 8], (p) => {
    const car = buildCar(build);
    p.add(car.root);
    return () => car.dispose();
  });
}
