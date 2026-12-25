/** A jointed mechanical space whale, 28 m long, that passes beside the last ravine. */
import * as T from "three";
import type { Track } from "../game/content.ts";
import { centerX } from "../game/track.ts";
import { batch, box, cyl, group, gun, mesh, plain, std, discard } from "./kit.ts";

// Its own soft turquoise light keeps the silhouette readable against the night sky.
const armour = std(0x5b7fb8, 0.5, 0.34);
const belly = std(0xc3d8f4, 0.3, 0.4);
armour.emissive.set(0x24558a);
belly.emissive.set(0x3f86a8);
const glow = plain(0x49e8d8);
// The landmark stays readable through the course fog.
armour.fog = belly.fog = glow.fog = false;

export function buildWhale(parent: T.Object3D, t: Track) {
  const root = group(parent);
  const segments: T.Group[] = [];
  // Eight armour plates along the spine, nose first (-Z).
  for (let i = 0; i < 8; i++) {
    const seg = group(root, 0, 0, i * 3 - 12);
    const r = [1.9, 2.7, 3.1, 3, 2.6, 2.1, 1.5, 0.95][i]!;
    const shell = mesh(seg, new T.SphereGeometry(r, 14, 10), armour);
    shell.scale.set(1, 0.82, 1.15);
    const under = mesh(seg, new T.SphereGeometry(r * 0.86, 12, 8), belly, 0, -r * 0.22, 0);
    under.scale.set(1, 0.7, 1.15);
    box(seg, gun, 0, r * 0.82, 0, 0.35, 0.5, 2.2, 0.12);
    for (const s of [-1, 1]) box(seg, glow, s * r * 0.98, 0.05, 0, 0.08, 0.22, 1.6);
    if (i === 0) for (const s of [-1, 1]) cyl(seg, glow, s * r * 0.9, 0.35, -0.7, 0.28, 0.28, 0.2, "x", 10);
    batch(seg);
    segments.push(seg);
  }
  const fins = [-1, 1].map((s) => {
    const fin = group(segments[2]!, s * 2.6, -0.9, 0);
    box(fin, armour, s * 2.8, 0, 0.5, 5.6, 0.22, 1.7, 0.1).rotation.y = -s * 0.4;
    box(fin, glow, s * 3, 0.13, 0.4, 4.4, 0.04, 0.14).rotation.y = -s * 0.4;
    return fin;
  });
  const tail = group(segments[7]!, 0, 0, 2);
  for (const s of [-1, 1]) box(tail, armour, s * 2, 0, 0.7, 4.3, 0.2, 1.5, 0.09).rotation.y = -s * 0.55;
  const last = t.gaps[t.gaps.length - 1]!;
  return {
    update(time: number, playerS: number) {
      // Appears well before the last ravine and drifts alongside it, high above the road plane.
      const u = (playerS - (last[0] - 190)) / 260;
      root.visible = u > 0 && u < 1;
      if (!root.visible) return;
      // Stays just outside the right rail, ahead of the car and inside the towers,
      // above the horizon so it never covers an obstacle, then swings out of frame.
      const s = playerS + 62 - u * 8;
      const away = Math.max(0, u - 0.75) * 140 + Math.max(0, 0.1 - u) * 250;
      const x = Math.max(centerX(t, s), centerX(t, playerS));
      root.position.set(x + 24 + away, 8 + Math.sin(time * 0.7) * 0.5, -s);
      // Three quarters turned, so the whole length reads.
      root.rotation.y = 0.85 + Math.sin(u * 4) * 0.1;
      segments.forEach((seg, i) => (seg.position.y = Math.sin(time * 1.6 - i * 0.55) * i * 0.16));
      tail.rotation.x = Math.sin(time * 1.6 - 5) * 0.45;
      fins.forEach((fin, i) => (fin.rotation.z = Math.sin(time * 1.3) * 0.22 * (i ? 1 : -1)));
    },
    dispose() {
      discard(root);
      root.removeFromParent();
    },
  };
}
