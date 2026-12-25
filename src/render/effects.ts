/** Pooled sparks, debris, boost mist and a short shock ring. */
import * as T from "three";
import { texture } from "./kit.ts";

interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; gravity: number }

export function buildEffects(parent: T.Object3D) {
  const sprite = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.25, "rgba(255,255,255,.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const dummy = new T.Object3D();
  const pool = (count: number, geometry: T.BufferGeometry, material: T.Material) => {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const list: Particle[] = Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, gravity: 0 }));
    let next = 0;
    parent.add(mesh);
    const api = {
      mesh,
      emit(p: Omit<Particle, "max">) {
        Object.assign(list[next++ % count]!, p, { max: p.life });
      },
      update(dt: number, face: T.Camera | null) {
        list.forEach((p, i) => {
          p.life = Math.max(0, p.life - dt);
          p.vy -= p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const u = p.life / p.max;
          dummy.position.set(p.x, p.y, p.z);
          if (face) dummy.quaternion.copy(face.quaternion);
          else dummy.rotation.set(p.life * 9, p.life * 7, 0);
          dummy.scale.setScalar(p.life > 0 ? p.size * (face ? 0.5 + u * 0.5 : Math.min(1, u * 3)) : 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
      clear() {
        list.forEach((p) => (p.life = 0));
        api.update(0, null);
      },
    };
    api.clear();
    return api;
  };
  const debris = pool(32, new T.BoxGeometry(0.3, 0.24, 0.3), new T.MeshBasicMaterial({ color: 0xff8a2a }));
  const sparks = pool(48, new T.PlaneGeometry(0.5, 0.5), new T.MeshBasicMaterial({ map: sprite, color: 0xffd36b, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  const mist = pool(70, new T.PlaneGeometry(1.6, 1.6), new T.MeshBasicMaterial({ map: sprite, color: 0x6fd8ff, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending }));
  const ringMaterial = new T.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, side: T.DoubleSide, depthWrite: false });
  const ring = new T.Mesh(new T.RingGeometry(0.8, 1, 36), ringMaterial);
  ring.visible = false;
  parent.add(ring);
  let ringLife = 0;
  const rnd = (n: number) => (Math.random() - 0.5) * n;

  return {
    /** Fragments flying outwards from a hit. */
    crash(at: T.Vector3, forward: number, hard: boolean) {
      for (let i = 0; i < 32; i++) debris.emit({ x: at.x, y: at.y + 0.6, z: at.z, vx: rnd(18), vy: Math.random() * 13, vz: -forward * 0.45 + rnd(14), life: 0.6 + Math.random() * 0.6, size: 1, gravity: 26 });
      for (let i = 0; i < 24; i++) sparks.emit({ x: at.x, y: at.y + 0.5, z: at.z, vx: rnd(22), vy: rnd(16), vz: -forward * 0.6 + rnd(18), life: 0.45, size: 1, gravity: 18 });
      if (hard) {
        ring.position.copy(at);
        ringLife = 0.35;
      }
    },
    spark(at: T.Vector3, forward: number) {
      for (let i = 0; i < 6; i++) sparks.emit({ x: at.x, y: at.y, z: at.z, vx: rnd(9), vy: Math.random() * 7, vz: -forward * 0.7 + rnd(6), life: 0.3, size: 0.6, gravity: 20 });
    },
    boost(at: T.Vector3, velocity: T.Vector3) {
      mist.emit({ x: at.x + rnd(0.5), y: at.y + rnd(0.4), z: at.z, vx: velocity.x * 0.35 + rnd(2), vy: velocity.y * 0.35 + rnd(2), vz: velocity.z * 0.35, life: 0.28, size: 1.1, gravity: -1 });
    },
    update(dt: number, camera: T.Camera) {
      debris.update(dt, null);
      sparks.update(dt, camera);
      mist.update(dt, camera);
      ringLife = Math.max(0, ringLife - dt);
      ring.visible = ringLife > 0;
      ring.scale.setScalar(1 + (0.35 - ringLife) * 26);
      ring.quaternion.copy(camera.quaternion);
      ringMaterial.opacity = ringLife * 2.4;
    },
    clear() {
      debris.clear();
      sparks.clear();
      mist.clear();
      ringLife = 0;
      ring.visible = false;
    },
  };
}
