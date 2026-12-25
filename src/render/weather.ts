/** Layered clouds below the road plus snow, rain or glowing dust around the camera. */
import * as T from "three";
import type { Track } from "../game/content.ts";
import { texture } from "./kit.ts";

export function buildWeather(parent: T.Object3D, t: Track, mobile: boolean) {
  const root = new T.Group();
  parent.add(root);
  const cloudMap = texture(512, 512, (c, w, h) => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 190; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = 18 + rnd() * 52;
      for (const dx of [-w, 0, w])
        for (const dy of [-h, 0, h]) {
          const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, "rgba(255,255,255,.2)");
          g.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = g;
          c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        }
    }
  });
  cloudMap.wrapS = cloudMap.wrapT = T.RepeatWrapping;
  cloudMap.repeat.set(4, 6);
  const tint = { moln: 0xbfd6f5, is: 0x9cc4e8, natt: 0x6a4fc0 }[t.id] ?? 0xffffff;
  const layers = [-19, -34].map((y, i) => {
    const material = new T.MeshBasicMaterial({ map: i ? cloudMap.clone() : cloudMap, color: tint, transparent: true, opacity: 0.7 - i * 0.2, depthWrite: false });
    const plane = new T.Mesh(new T.PlaneGeometry(520, 760), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = y;
    root.add(plane);
    return plane;
  });

  const count = (mobile ? 0.5 : 1) * (t.weather === "snow" ? 900 : t.weather === "rain" ? 800 : 260);
  const rain = t.weather === "rain";
  const positions = new Float32Array(count * (rain ? 6 : 3));
  const seeds = Array.from({ length: count }, (_, i) => [((i * 73.7) % 60) - 30, (i * 29.3) % 24, -((i * 41.9) % 70) + 14]);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  const flake = texture(32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "#fff");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
  });
  const material = rain
    ? new T.LineBasicMaterial({ color: 0xa9c8ff, transparent: true, opacity: 0.42 })
    : new T.PointsMaterial({
        color: t.weather === "snow" ? 0xffffff : 0xffe2b0, map: flake, size: t.weather === "snow" ? 0.28 : 0.16,
        transparent: true, opacity: t.weather === "snow" ? 0.95 : 0.6, depthWrite: false,
      });
  const particles = rain ? new T.LineSegments(geometry, material) : new T.Points(geometry, material);
  particles.frustumCulled = false;
  root.add(particles);

  return {
    update(time: number, camera: T.Camera, speed: number) {
      layers.forEach((l, i) => {
        l.position.z = camera.position.z;
        const map = (l.material as T.MeshBasicMaterial).map!;
        map.offset.set(time * (0.004 + i * 0.003), -camera.position.z / (760 / 6) + time * 0.002);
      });
      const fall = rain ? 22 : t.weather === "snow" ? 2.4 : 0.35;
      seeds.forEach(([x, y, z], i) => {
        const py = (((y! - time * fall) % 24) + 24) % 24;
        const px = x! + Math.sin(time * 0.8 + i) * (rain ? 0 : 0.7);
        // Particles drift towards the camera faster at speed for a sense of motion.
        const pz = ((((z! + time * speed * 0.6) % 70) + 70) % 70) - 56;
        const o = i * (rain ? 6 : 3);
        positions[o] = camera.position.x + px;
        positions[o + 1] = camera.position.y - 9 + py;
        positions[o + 2] = camera.position.z + pz;
        if (rain) {
          positions[o + 3] = positions[o]!;
          positions[o + 4] = positions[o + 1]! - 0.9;
          positions[o + 5] = positions[o + 2]! + speed * 0.025;
        }
      });
      geometry.attributes.position!.needsUpdate = true;
    },
    dispose() {
      layers.forEach((l) => {
        l.geometry.dispose();
        (l.material as T.MeshBasicMaterial).map?.dispose();
        (l.material as T.Material).dispose();
      });
      geometry.dispose();
      material.dispose();
      flake.dispose();
      root.removeFromParent();
    },
  };
}
