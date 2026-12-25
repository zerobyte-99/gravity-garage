/** Original vector motifs drawn into textures. */
import * as T from "three";
import { texture } from "./kit.ts";

const cache = new Map<string, T.MeshBasicMaterial>();
function material(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  let m = cache.get(key);
  if (!m) cache.set(key, (m = new T.MeshBasicMaterial({ map: texture(w, h, draw), transparent: true, depthWrite: false })));
  return m;
}
export function textDecal(content: string, color = "#fff", w = 512, h = 192): T.MeshBasicMaterial {
  return material(content + color + w + h, w, h, (c) => {
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "italic 1000 " + h * 0.96 + "px Arial,sans-serif";
    c.fillText(content, w / 2, h * 0.54, w * 0.96);
  });
}

const INK = "#101724";
function motif(c: CanvasRenderingContext2D, id: string): void {
  c.fillStyle = INK;
  c.strokeStyle = INK;
  c.lineWidth = 22;
  c.lineCap = c.lineJoin = "round";
  const path = (d: string) => c.stroke(new Path2D(d));
  if (id === "wing") {
    // Cloud wing: a puffed cloud trailing three feathers.
    c.fill(new Path2D("M90 176C40 176 40 108 96 108C100 56 176 40 204 92C246 72 284 114 260 146C292 150 292 176 262 176Z"));
    path("M280 92H470M296 130H440M300 168H396");
  } else if (id === "snow") {
    c.translate(256, 128);
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      path("M0 0V-108M0 -62L30 -92M0 -62L-30 -92");
    }
  } else if (id === "bolt") {
    c.fill(new Path2D("M246 16L130 142H214L178 240L246 160V104Z"));
    c.fill(new Path2D("M282 16L382 16L330 96H398L272 240L300 140H270Z"));
  }
}
/** Side panel art: the start car shows 07, other choices replace it. */
export function sideDecal(id: string): T.MeshBasicMaterial {
  if (id === "07") return textDecal("07", INK, 280, 192);
  if (id === "volt") return textDecal("VOLT", INK, 512, 256);
  return material("motif" + id, 512, 256, (c) => motif(c, id));
}
