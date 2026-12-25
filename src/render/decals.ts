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
  } else if (id === "stjarna") {
    c.fill(new Path2D("M256 14L288 96H376L305 150L332 236L256 184L180 236L207 150L136 96H224Z"));
    path("M60 100H120M40 150H130M400 100H450M390 150H470");
  } else if (id === "flamma") {
    c.fill(new Path2D("M40 200C120 190 120 120 200 130C170 90 230 80 260 40C270 100 330 90 320 140C380 120 420 90 480 60C450 130 480 150 420 200C300 250 160 240 40 200Z"));
  } else if (id === "tass") {
    for (const [x, y, rx, ry] of [[256, 166, 70, 56], [160, 100, 30, 38], [224, 56, 30, 40], [296, 56, 30, 40], [358, 100, 30, 38]] as const) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      c.fill();
    }
  } else if (id === "krona") {
    c.fill(new Path2D("M130 200L110 60L190 122L256 30L322 122L402 60L382 200Z"));
    path("M130 232H382");
  } else if (id === "komet") {
    c.beginPath();
    c.arc(370, 110, 60, 0, Math.PI * 2);
    c.fill();
    path("M40 210L300 90M80 140L290 70M120 236L330 150");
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
