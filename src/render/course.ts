/** Builds one world from the shared track data. Only the selected course exists at a time. */
import * as T from "three";
import { onIce, type Track } from "../game/content.ts";
import type { Level } from "../game/level.ts";
import { RAMP_LENGTH, centerX, cratesAt, edgeAt, gapAt, gearPosition, roadHeight, secretSide, segments, slopeX } from "../game/track.ts";
import { textDecal } from "./decals.ts";
import { airBalloons, airGems, ringRadius, ringsOf } from "../game/air.ts";
import { crateModel, gearModel, gemModel } from "./pickups.ts";
import { amber, batch, box, cyl, dark, group, gun, ice, lime, mesh, plain, red, shade, std, steel, texture, white, discard } from "./kit.ts";

export interface Theme {
  fog: number; fogNear: number; fogFar: number; road: T.Material; ramp: T.Material; structure: T.Material;
  glow: T.Material; glow2: T.Material; sky: string; hemi: [number, number]; key: number;
}
const roadMoln = std(0x18283d, 0.39, 0.62);
const plate = std(0x2b405e, 0.47, 0.44);
export const THEMES: Record<string, Theme> = {
  moln: {
    fog: 0x9bbee6, fogNear: 68, fogFar: 263, road: roadMoln, ramp: gun, structure: plate, glow: ice,
    glow2: plain(0x269dd9), sky: "/art/molnpasset.png", hemi: [0xd9ecff, 0xaabddc], key: 0xffebd8,
  },
  is: {
    fog: 0x6f93bd, fogNear: 55, fogFar: 245, road: std(0x35506e, 0.02, 0.94), ramp: std(0x587a9c, 0.05, 0.85),
    structure: std(0x52739b, 0.25, 0.3), glow: plain(0x8ff3ff), glow2: plain(0x7aa6ff), sky: "/art/isklyftan.webp",
    hemi: [0xcfe6ff, 0x7f9fce], key: 0xbfd8ff,
  },
  natt: {
    fog: 0x1d1a44, fogNear: 50, fogFar: 235, road: std(0x141a30, 0.04, 0.92), ramp: std(0x252a4a, 0.5, 0.35),
    structure: std(0x3b2f62, 0.45, 0.42), glow: plain(0x35f0d0), glow2: plain(0xb071ff), sky: "/art/nattreaktorn.webp",
    hemi: [0xbdb4ff, 0x4a4f8c], key: 0xc9b8ff,
  },
  lava: {
    fog: 0x6e241c, fogNear: 56, fogFar: 245, road: std(0x2a1a1c, 0.25, 0.75), ramp: std(0x4a2a26, 0.3, 0.6),
    structure: std(0x3a2228, 0.2, 0.8), glow: plain(0xffa62b), glow2: plain(0xff4d1f), sky: "/art/vulkanen.webp",
    hemi: [0xffd0b0, 0x8a3a30], key: 0xffc49a,
  },
  djungel: {
    fog: 0x3f7a64, fogNear: 48, fogFar: 232, road: std(0x23382f, 0.12, 0.85), ramp: std(0x4a5a34, 0.1, 0.8),
    structure: std(0x6d7a5a, 0.05, 0.9), glow: plain(0xd6ff5c), glow2: plain(0x3fe0a0), sky: "/art/djungeln.webp",
    hemi: [0xe4ffd8, 0x3d6a48], key: 0xfff0c0,
  },
  rymd: {
    fog: 0x0e0c2c, fogNear: 75, fogFar: 270, road: std(0x1a1f42, 0.5, 0.4), ramp: std(0x2a3266, 0.55, 0.35),
    structure: std(0x4a4f86, 0.7, 0.3), glow: plain(0x52e6ff), glow2: plain(0xff6ad5), sky: "/art/rymden.webp",
    hemi: [0xc8d0ff, 0x4a3f90], key: 0xdfe4ff,
  },
  oken: {
    fog: 0xc0705a, fogNear: 62, fogFar: 255, road: std(0x3a2a2a, 0.1, 0.9), ramp: std(0x6a4232, 0.15, 0.75),
    structure: std(0x9a5a3c, 0.05, 0.9), glow: plain(0xffd25a), glow2: plain(0x3fd8c8), sky: "/art/oknen.webp",
    hemi: [0xffe6c0, 0xa8604a], key: 0xffd8a0,
  },
  godis: {
    fog: 0xc078b8, fogNear: 60, fogFar: 250, road: std(0x35224a, 0.15, 0.8), ramp: std(0x6a3a7a, 0.2, 0.6),
    structure: std(0xc05a98, 0.1, 0.6), glow: plain(0xff7ac0), glow2: plain(0x6af0e0), sky: "/art/godislandet.webp",
    hemi: [0xffe4f6, 0x8a5aa8], key: 0xffe0f0,
  },
};
const rock = std(0x231318, 0.1, 0.95);
const molten = plain(0xff6a14);
const leaf = std(0x2f8a4a, 0, 0.85);
const leaf2 = std(0x57b04a, 0, 0.85);
const trunk = std(0x4a3626, 0, 0.95);
const moss = std(0x55664a, 0, 0.95);
const sandstone = std(0x8a4a36, 0, 0.95);
const cactus = std(0x2f7a54, 0, 0.8);
const sugar = std(0xfff0f8, 0, 0.55);
const candy = [0xff5a96, 0x52d8c8, 0xffc84a, 0x9a78ff].map((color) => std(color, 0.05, 0.35));

export interface Course {
  root: T.Group;
  theme: Theme;
  setGem(index: number, visible: boolean): void;
  setCrate(index: number, visible: boolean): void;
  setGear(visible: boolean): void;
  /** Lights the ring to fly through next (flight courses only). */
  setRing(next: number): void;
  /** Moves the sliding crates to where they are at this race time. */
  setClock(seconds: number): void;
  reset(): void;
  update(time: number, playerS: number): void;
  dispose(): void;
}

const CHUNK = 90;
const stripe = plain(0xe4eeff);
const iceSheet = std(0x9fe8ff, 0.55, 0.08);
// Softer on the road, so the sheen reads as ice and not as a lamp.
const icePatch = std(0x6fb0d8, 0.1, 0.7);

export function buildCourse(t: Track, air = false, level: Level = "normal"): Course {
  const theme = THEMES[t.world] ?? THEMES.moln!;
  const root = new T.Group();
  const chunks = new Map<number, T.Group>();
  const chunk = (s: number) => {
    const k = Math.floor(s / CHUNK);
    let g = chunks.get(k);
    if (!g) chunks.set(k, (g = group(root)));
    return g;
  };
  /** Frame aligned with the road at s (y = road surface). */
  const frame = (s: number, y = roadHeight(t, s) ?? 0) => {
    const f = group(chunk(s), centerX(t, s), y, -s);
    f.rotation.order = "YXZ";
    f.rotation.y = -Math.atan(slopeX(t, s));
    return f;
  };
  const isIce = (s: number) => onIce(t, s);

  for (const [s0, s1] of segments(t)) {
    const mid = (s0 + s1) / 2;
    const y0 = roadHeight(t, s0)!,
      y1 = roadHeight(t, s1)!;
    const len = Math.hypot(s1 - s0, y1 - y0) * 1.02;
    const r = frame(mid, (y0 + y1) / 2);
    r.rotation.x = Math.atan((y1 - y0) / (s1 - s0));
    const left = edgeAt(t, mid, -1),
      right = edgeAt(t, mid, 1);
    const up = y1 > y0 + 0.02;
    const k = Math.round(mid);
    box(r, up ? theme.ramp : theme.road, (right - left) / 2, -0.27, 0, left + right + 0.7, 0.54, len);
    if (isIce(mid)) box(r, icePatch, 0, 0.006, 0, 19, 0.012, len);
    for (const i of [-1, 1]) {
      const a = edgeAt(t, s0, i),
        b = edgeAt(t, s1, i);
      const rail = group(r, (i * (a + b)) / 2, 0, 0);
      rail.rotation.y = -Math.atan((i * (b - a)) / (s1 - s0));
      box(rail, gun, 0, 0.28, 0, 0.68, 0.78, len);
      box(rail, k % 16 < 8 ? theme.glow : theme.glow2, 0, 0.69, 0, 0.58, 0.051, len);
      box(r, white, i * 9.31, 0.014, 0, 0.119, 0.022, len);
      if (k % 8 < 2) box(r, steel, i * 3.3, 0.022, 0, 0.12, 0.02, len);
      if (up && k % 4 < 2) box(r, lime, i * 3.98, 0.039, 0, 8.35, 0.047, 0.481).rotation.y = -i * 0.24;
      if (!up && k % 16 < 2 && Math.abs((i > 0 ? right : left) - 10.15) < 0.1) {
        box(r, gun, i * 9.96, 1.35, 0, 0.486, 2.85, 0.61);
        box(r, theme.glow, i * 9.95, 2.52, 0, 0.537, 0.453, 0.642);
      }
    }
    if (k % 8 < 2) box(r, gun, 0, 0.016, 0, 19.5, 0.015, 0.072);
  }

  // Ramp lips, support pylons and the magnetic landing fields.
  const fields: T.Mesh[] = [];
  const fieldMaterial = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    map: texture(128, 256, (c, w, h) => {
      for (let i = 0; i < 8; i++) {
        c.strokeStyle = `rgba(120,240,255,${0.16 + i * 0.09})`;
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(6, h - i * 30 - 6);
        c.lineTo(w / 2, h - i * 30 - 30);
        c.lineTo(w - 6, h - i * 30 - 6);
        c.stroke();
      }
    }),
  });
  for (const [a, b] of t.gaps) {
    const lip = frame(a - 0.3);
    box(lip, amber, 0, 0.05, 0, 19.6, 0.08, 0.55);
    for (const s of [a - 2, a - RAMP_LENGTH / 2, b + 2]) {
      const y = roadHeight(t, s) ?? 0;
      for (const i of [-1, 1]) cyl(chunk(s), theme.structure, centerX(t, s) + i * 7, y - 20, -s, 0.7, 1.5, 39, "y", 6);
    }
    if (air) continue;
    for (let j = 0; j < 3; j++) {
      const f = frame(b + 3 + j * 4);
      const m = mesh(f, new T.PlaneGeometry(17, 3.6), fieldMaterial, 0, 0.07 + j * 0.002, 0);
      m.rotation.x = -Math.PI / 2;
      fields.push(m);
      f.userData.field = true;
    }
    // Field emitters beside the landing: the visible reason the jump is caught.
    for (const i of [-1, 1]) {
      const f = frame(b + 1.5);
      box(f, gun, i * 10.9, 0.9, 0, 0.9, 1.8, 1.4, 0.15);
      cyl(f, theme.glow, i * 10.9, 2.1, 0, 0.45, 0.2, 0.7, "y", 10);
    }
  }

  // Checkpoint portals and the finish.
  (air ? [] : t.gates).forEach((s, n) => {
    const g = frame(s, 0);
    const finish = n === t.gates.length - 1;
    const wide = Math.max(10.05, edgeAt(t, s, secretSide(t)) + 0.6);
    for (const i of [-1, 1]) {
      const x = i === secretSide(t) ? wide : 10.05;
      box(g, theme.structure, x * i, 4.24, 0, 1.26, 9.3, 1.59, 0.18).rotation.z = 0.12 * i;
      box(g, finish ? lime : theme.glow, x * i, 4.25, 0.84, 0.224, 8.75, 0.055).rotation.z = 0.12 * i;
      box(g, white, 8.58 * i, 9, 0, 3.8, 1.26, 1.55).rotation.z = -i * 0.53;
    }
    box(g, theme.structure, 0, 9.82, 0, 14.7, 1.24, 1.52);
    box(g, finish ? lime : theme.glow, 0, 9.29, 0.81, 14.53, 0.145, 0.12);
    if (finish) {
      for (let j = 0; j < 20; j++) for (let k = 0; k < 2; k++) box(g, (j + k) % 2 ? dark : white, j - 9.5, 0.046, k, 1, 0.04, 1);
      mesh(g, new T.PlaneGeometry(9, 2.25), textDecal("MÅL", "#d2ff32", 1024, 256), 0, 11.6, 0.1);
      for (const i of [-1, 1]) {
        cyl(g, steel, i * 8, 12, 0, 0.09, 0.09, 3.4);
        for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) box(g, (j + k) % 2 ? dark : white, i * 8 + (j + 0.5) * 0.55, 13.4 - k * 0.55, 0, 0.55, 0.55, 0.08);
      }
    } else for (let j = -1; j < 2; j++) for (const i of [-1, 1]) box(g, lime, j * 2.35 + i * 0.393, 9.992, 0.81, 0.974, 0.204, 0.062).rotation.z = -i * 0.55;
  });

  // Signs with arrows before every ramp.
  const arrow = textDecal("▲ ▲ ▲", "#d2ff32", 1024, 256);
  for (const [a] of air ? [] : t.gaps) {
    const g = frame(a - RAMP_LENGTH - 14, 0);
    for (const i of [-1, 1]) {
      box(g, gun, i * 11.6, 1.6, 0, 0.25, 3.2, 0.25);
      box(g, theme.structure, i * 11.6, 3.7, 0, 3.4, 1.3, 0.2, 0.08);
      mesh(g, new T.PlaneGeometry(3, 0.75), arrow, i * 11.6, 3.7, 0.12);
    }
  }

  scenery(t, theme, chunk, air);

  const side = secretSide(t);
  const screenMaterial = new T.MeshBasicMaterial({ color: 0x7c5cff, transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide });
  if (!air) {
  // Hidden path: a light screen hides the cog wheel; a small signal marks the way in.
  const screen = frame(t.secret[0] + 1, 0);
  const panel = mesh(screen, new T.PlaneGeometry(9, 3.4), screenMaterial, side * 10.7, 1.9, 0);
  panel.rotation.y = Math.PI / 2;
  panel.userData.field = true;
  for (const z of [-4.6, 4.6]) box(screen, gun, side * 10.7, 1.9, z, 0.3, 3.8, 0.3);
  const signal = frame(t.secret[0] - 17, 0);
  box(signal, amber, side * 9.2, 0.05, 0, 0.5, 0.04, 4);
  box(signal, amber, side * 10.1, 1.5, 3, 0.35, 0.35, 0.35, 0.1);

  }

  // Speed pads: three lime arrows flat on the road.
  for (const [s, x] of air ? [] : (t.pads ?? [])) {
    const f = frame(s);
    f.translateX(x);
    box(f, gun, 0, 0.02, 0, 4.2, 0.03, 4.6);
    for (let j = 0; j < 3; j++) for (const i of [-1, 1]) box(f, lime, i * 0.72, 0.045, 1.3 - j * 1.3, 1.7, 0.03, 0.42).rotation.y = -i * 0.6;
  }

  // Side wind: rows of arrows that point the way it pushes, on the road or floating beside the air course.
  for (const [a, b, push] of t.winds ?? []) {
    const side = Math.sign(push);
    for (let s = a + 4; s < b; s += 12) {
      if (gapAt(t, s) >= 0) continue;
      const spots = air ? [[-11 * side, 6], [-11 * side, 10]] : [[-4, 0.05], [1, 0.05]];
      for (const [x, lift] of spots) {
        const f = frame(s, (roadHeight(t, s) ?? 0) + lift!);
        f.translateX(x!);
        for (const k of [0, 1.5])
          for (const i of [-1, 1]) box(f, white, k * side, 0, i * 0.45, 1.25, 0.035, 0.2).rotation.y = i * side * 0.65;
      }
    }
  }

  // In the air the checkpoints are rings; the next one lights up.
  const rings = (air ? ringsOf(t) : []).map((spot, i, all) => {
    const g = group(chunk(spot.s), centerX(t, spot.s) + spot.x, spot.y, -spot.s);
    g.rotation.y = -Math.atan(slopeX(t, spot.s));
    const last = i === all.length - 1;
    const radius = last ? 3.6 : ringRadius(t, level) + 0.35;
    const hoop = mesh(g, new T.TorusGeometry(radius, 0.24, 8, 36), i ? theme.glow2 : lime, 0, 0, 0);
    mesh(g, new T.TorusGeometry(radius + 0.34, 0.09, 6, 36), white, 0, 0, 0);
    if (last) mesh(g, new T.PlaneGeometry(6, 1.5), textDecal("MÅL", "#d2ff32", 1024, 256), 0, radius + 1.3, 0);
    g.userData.field = true;
    return hoop;
  });
  chunks.forEach((g) => {
    // Fields and screens animate, so they stay separate meshes.
    const moving = g.children.filter((c) => c.children.some((m) => m.userData.field));
    moving.forEach((m) => root.add(m));
    batch(g);
  });

  const balloons = air ? airBalloons(t, 0) : [];
  const crates = air
    ? balloons.map(({ s, x, y }, i) => {
        const g = group(root, centerX(t, s) + x, y, -s);
        const skin = [red, amber, theme.glow2][i % 3]!;
        mesh(g, new T.SphereGeometry(1.15, 16, 12), skin, 0, 0.15, 0).scale.set(1, 1.18, 1);
        cyl(g, skin, 0, -1.22, 0, 0.14, 0.03, 0.24, "y", 8);
        cyl(g, white, 0, -1.9, 0, 0.02, 0.02, 1.2, "y", 4);
        batch(g);
        shade(root, centerX(t, s) + x, -s, 2.4, 2.4, (roadHeight(t, s) ?? 0) + 0.03);
        return { g, shadow: root.children[root.children.length - 1]! };
      })
    : cratesAt(t, 0).map(([s, x]) => {
    const g = crateModel(root);
    g.position.set(centerX(t, s) + x, (roadHeight(t, s) ?? 0) + 1.27, -s);
    g.rotation.y = -Math.atan(slopeX(t, s));
    shade(root, centerX(t, s) + x, -s, 3.6, 3.6, (roadHeight(t, s) ?? 0) + 0.03);
    return { g, shadow: root.children[root.children.length - 1]! };
  });
  const gemSpots = air
    ? airGems(t)
    : t.gems.map(([s, x]) => ({ s, x, y: gapAt(t, s) >= 0 ? 7 : (roadHeight(t, s) ?? 0) + 1.62 }));
  const gems = gemSpots.map(({ s, x, y }) => {
    const gem = gemModel(root);
    gem.root.position.set(centerX(t, s) + x, y, -s);
    return gem;
  });
  const gearAt = gearPosition(t);
  const gear = gearModel(root);
  gear.position.set(centerX(t, gearAt[0]) + gearAt[1], 1.7, -gearAt[0]);
  gear.visible = !air;

  return {
    root,
    theme,
    setGem(i, v) { if (gems[i]) gems[i]!.root.visible = v; },
    setCrate(i, v) { const c = crates[i]; if (c) c.g.visible = c.shadow.visible = v; },
    setGear(v) { gear.visible = v; },
    setRing(next) {
      rings.forEach((ring, i) => (ring.material = i === next ? lime : theme.glow2));
    },
    reset() {
      gems.forEach((g) => (g.root.visible = true));
      crates.forEach((c) => (c.g.visible = c.shadow.visible = true));
      gear.visible = !air;
    },
    setClock(seconds) {
      if (!t.movers?.length) return;
      (air ? airBalloons(t, seconds) : cratesAt(t, seconds).map(([s, x]) => ({ s, x }))).forEach(({ s, x }, i) => {
        if (i < t.crates.length) return;
        const c = crates[i]!;
        c.g.position.x = c.shadow.position.x = centerX(t, s) + x;
      });
    },
    update(time, playerS) {
      for (const g of gems) {
        g.ring.rotation.y = time * 2.4;
        g.core.rotation.y = -time * 2;
      }
      gear.rotation.y = time * 1.6;
      fieldMaterial.opacity = 0.62 + 0.3 * Math.sin(time * 6);
      screenMaterial.opacity = 0.55 + 0.08 * Math.sin(time * 3);
      // Far sections are fogged out anyway.
      chunks.forEach((g, k) => (g.visible = (k + 1) * CHUNK > playerS - 70 && k * CHUNK < playerS + 340));
    },
    dispose() {
      discard(root);
      root.removeFromParent();
      fieldMaterial.map?.dispose();
      fieldMaterial.dispose();
      screenMaterial.dispose();
    },
  };
}

/** Distinct silhouettes per world, placed well outside the drivable area. */
function scenery(t: Track, theme: Theme, chunk: (s: number) => T.Group, air: boolean): void {
  for (let j = 0; j < Math.ceil((t.length + 140) / 13); j++) {
    const s = j * 13 + 8;
    const g = chunk(s);
    const x = centerX(t, s) + (j % 2 ? 1 : -1) * (27 + 20 * Math.sin(j * 1.76) ** 2);
    const h = 10 + 25 * Math.cos(j * 2.85) ** 4;
    if (t.world === "moln") {
      cyl(g, theme.structure, x, -28, -s, 3, 6, 56 + h, "y", 6);
      cyl(g, gun, x, h / 2 + 1, -s, 3.41, 3.41, 1.7, "y", 6);
      cyl(g, theme.glow, x, h / 2 + 1.9, -s, 3.39, 3.39, 0.12, "y", 6);
      cyl(g, white, x, h / 2 + 3, -s, 1.47, 2.02, 2, "y", 6);
      cyl(g, steel, x, h / 2 + 6, -s, 0.12, 0.237, 6);
      cyl(g, red, x, h / 2 + 9, -s, 0.21, 0.21, 0.52);
    } else if (t.world === "is") {
      // Leaning ice shards around a dark rock core, snow capped.
      cyl(g, std3, x, -30, -s, 4.5, 8, 52, "y", 5);
      for (let k = 0; k < 4; k++) {
        const hh = h * (1 - k * 0.17) + 6;
        const shard = cyl(g, k ? theme.structure : iceSheet, x + Math.cos(k * 2.3 + j) * 3.2, hh / 2 - 6, -s + Math.sin(k * 2.3 + j) * 3.2, 0.05, 2.3 - k * 0.3, hh, "y", 5);
        shard.rotation.z = Math.sin(k * 3.1 + j) * 0.16;
      }
      cyl(g, white, x, -3.6, -s, 4.7, 5.2, 1.1, "y", 5);
      if (j % 5 === 0) cyl(g, theme.glow2, x, h + 2, -s, 0.2, 0.2, 2.5);
    } else if (t.world === "lava") {
      // Basalt pillars with glowing seams above a lava sea.
      cyl(g, rock, x, -30, -s, 3.4, 6.5, 54, "y", 7);
      cyl(g, molten, x, -15, -s, 6.1, 6.2, 0.7, "y", 7);
      for (let k = 0; k < 3; k++) {
        const hh = h * (0.9 - k * 0.22) + 3;
        const px = x + Math.cos(k * 2.1 + j) * 2.1,
          pz = -s + Math.sin(k * 2.1 + j) * 2.1;
        cyl(g, theme.structure, px, hh / 2 - 4, pz, 1.3, 1.5, hh, "y", 6);
        cyl(g, k ? theme.glow2 : theme.glow, px, hh - 4, pz, 1.05, 1.05, 0.25, "y", 6);
      }
      if (j % 4 === 0) cyl(g, rock, x + (j % 2 ? 14 : -14), -14, -s, 1, 9, 34, "y", 8), cyl(g, molten, x + (j % 2 ? 14 : -14), 3.1, -s, 1.1, 1.1, 0.4, "y", 8);
    } else if (t.world === "djungel") {
      // Giant trees, and a stepped temple block now and then.
      cyl(g, moss, x, -30, -s, 4, 6, 52, "y", 9);
      if (j % 6 === 3) {
        for (let k = 0; k < 4; k++) box(g, moss, x, -2 + k * 2.6, -s, 9 - k * 1.8, 2.6, 9 - k * 1.8, 0.2);
        box(g, theme.glow, x, 9, -s, 1.4, 1.6, 1.4, 0.2);
      } else {
        cyl(g, trunk, x, h / 2 - 3, -s, 0.55, 1.1, h + 3, "y", 7);
        for (let k = 0; k < 4; k++) cyl(g, k % 2 ? leaf2 : leaf, x + Math.cos(k * 1.7 + j) * 2.3, h - 2 + k * 1.3, -s + Math.sin(k * 1.7 + j) * 2.3, 0.4, 4.4 - k * 0.5, 2.6, "y", 8);
        cyl(g, leaf2, x, h + 4, -s, 0.2, 3, 2.4, "y", 8);
      }
    } else if (t.world === "rymd") {
      // Drifting rocks and ringed beacons; nothing holds them up.
      const y = h * 0.55 - 9 + 14 * Math.sin(j * 2.3);
      mesh(g, new T.IcosahedronGeometry(2.4 + 2.2 * Math.sin(j * 1.3) ** 2, 0), theme.structure, x, y, -s).rotation.set(j, j * 2, 0);
      mesh(g, new T.IcosahedronGeometry(1.1, 0), theme.structure, x + 6 * Math.sin(j), y - 9, -s + 4).rotation.set(j * 3, j, 0);
      if (j % 3 === 0) {
        cyl(g, steel, x, y + 8, -s, 0.5, 0.5, 7, "y", 8);
        mesh(g, new T.TorusGeometry(3.4, 0.22, 8, 28), theme.glow, x, y + 9, -s).rotation.x = 1.25;
        cyl(g, theme.glow2, x, y + 12.2, -s, 0.3, 0.3, 0.8);
      }
    } else if (t.world === "oken") {
      // Banded mesas rising from the sand, with cacti and a stone arch now and then.
      cyl(g, sandstone, x, -30, -s, 5, 8, 52, "y", 7);
      if (j % 2 === 0) {
        for (let k = 0; k < 3; k++) cyl(g, k % 2 ? theme.structure : sandstone, x, -3 + k * (h / 3.4), -s, 4.6 - k * 0.7, 5 - k * 0.7, h / 3.4, "y", 7);
      } else {
        const top = -4 + h * 0.6;
        cyl(g, cactus, x, top / 2 - 2, -s, 0.75, 0.85, top + 8, "y", 8);
        for (const i of [-1, 1]) {
          const at = top - 2 - (i + 1);
          box(g, cactus, x + i * 1.4, at, -s, 2.2, 0.8, 0.8, 0.3);
          cyl(g, cactus, x + i * 2.3, at + 1.4, -s, 0.45, 0.45, 3, "y", 8);
        }
        cyl(g, theme.glow, x, top + 2.4, -s, 0.35, 0.5, 0.4, "y", 8);
      }
      if (!air && j % 9 === 4 && Math.abs(s - t.secret[0]) > 30) mesh(g, new T.TorusGeometry(16, 1.3, 7, 20, Math.PI), sandstone, centerX(t, s), -1, -s);
    } else if (t.world === "godis") {
      // Lollipops, candy canes and gumdrops on frosted cake columns.
      cyl(g, theme.structure, x, -30, -s, 4.4, 5.4, 52, "y", 12);
      cyl(g, sugar, x, -3.6, -s, 5, 4.6, 1.2, "y", 12);
      const color = candy[j % 4]!;
      if (j % 3 === 0) {
        cyl(g, sugar, x, h / 2 - 2, -s, 0.35, 0.35, h + 4, "y", 8);
        mesh(g, new T.CylinderGeometry(3.2, 3.2, 0.8, 22), color, x, h + 2.6, -s).rotation.x = Math.PI / 2;
        mesh(g, new T.TorusGeometry(2, 0.3, 6, 24), sugar, x, h + 2.6, -s + 0.42);
        mesh(g, new T.TorusGeometry(0.8, 0.3, 6, 16), sugar, x, h + 2.6, -s + 0.42);
      } else if (j % 3 === 1) {
        for (let k = 0; k < Math.ceil(h / 2.4) + 2; k++) cyl(g, k % 2 ? sugar : color, x, -3 + k * 2, -s, 0.8, 0.8, 2, "y", 8);
        mesh(g, new T.TorusGeometry(1.8, 0.8, 8, 12, Math.PI), color, x + 1.8, -4 + (Math.ceil(h / 2.4) + 2) * 2, -s);
      } else {
        for (let k = 0; k < 3; k++) mesh(g, new T.SphereGeometry(2.6 - k * 0.6, 14, 10), candy[(j + k) % 4]!, x + Math.cos(k * 2.2 + j) * 2.4, -1.6 + k * 0.5, -s + Math.sin(k * 2.2 + j) * 2.4).scale.set(1, 1.15, 1);
      }
    } else {
      // Fusion towers: stacked drums, glowing rings and arching conduits.
      cyl(g, theme.structure, x, -30, -s, 3.6, 5.6, 58, "y", 12);
      for (let k = 0; k < 3; k++) {
        cyl(g, gun, x, 1 + k * 4.4, -s, 3.1 - k * 0.5, 3.5 - k * 0.5, 3.6, "y", 12);
        cyl(g, k % 2 ? theme.glow2 : theme.glow, x, 3 + k * 4.4, -s, 3.3 - k * 0.5, 3.3 - k * 0.5, 0.22, "y", 12);
      }
      cyl(g, theme.glow, x, 15 + h / 4, -s, 0.35, 0.35, h / 2 + 3);
      // Skipped, not hidden: batching ignores visibility. No arches over the hidden
      // path or around the last ravine, where the space whale needs open sky.
      const last = t.gaps[t.gaps.length - 1]![0];
      if (!air && j % 3 === 0 && Math.abs(s - t.secret[0]) > 30 && (s < last - 140 || s > last + 150)) {
        mesh(g, new T.TorusGeometry(17, 0.55, 8, 40, Math.PI), theme.structure, centerX(t, s), -1, -s);
        mesh(g, new T.TorusGeometry(16.4, 0.09, 6, 40, Math.PI), theme.glow2, centerX(t, s), -1, -s);
      }
    }
  }
  // The pillar the second hidden path goes around.
  if (t.id === "is") {
    const g = chunk(t.secret[0]);
    const x = centerX(t, t.secret[0]) + 8 + 9.5;
    cyl(g, iceSheet, x, 5, -t.secret[0], 0.4, 2.4, 14, "y", 6);
    cyl(g, theme.structure, x, -20, -t.secret[0], 2.6, 4, 38, "y", 6);
  }
}
const std3 = std(0x1c2f4d, 0.2, 0.85);
