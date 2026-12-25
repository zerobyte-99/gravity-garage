/**
 * Deterministic painter for the Isklyftan and Nattreaktorn backdrops (no image service).
 * Run: node scripts/make-backgrounds.mjs   (CHROME_PATH selects the browser)
 * Seeds: is = 2026, natt = 4711. Output: public/art/*.webp, 1920x1080.
 * Composition follows molnpasset.png: ringed planet upper right, cliffs framing both sides,
 * a far range on the horizon, a sea of clouds and a calm lower third behind the interface.
 */
import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";

function paint(theme) {
  const W = 1920, H = 1080, HZ = 540;
  const ice = theme === "is";
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");

  /* ---------- Noise ---------- */
  let seed = ice ? 2026 : 4711;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const table = new Float32Array(65536);
  for (let i = 0; i < table.length; i++) table[i] = rnd();
  const at = (x, y) => table[((y & 255) << 8) | (x & 255)];
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), d = at(xi, yi + 1), e = at(xi + 1, yi + 1);
    return a + (b - a) * u + (d - a + (a - b - d + e) * u) * v;
  };
  const fbm = (x, y, oct = 5) => {
    let sum = 0, amp = 0.5;
    for (let o = 0; o < oct; o++) {
      sum += noise(x, y) * amp;
      x = x * 2.03 + 17.1;
      y = y * 2.01 + 9.7;
      amp *= 0.5;
    }
    return sum / (1 - amp * 2);
  };
  const ridged = (x, y, oct = 5) => {
    let sum = 0, amp = 0.5;
    for (let o = 0; o < oct; o++) {
      const n = 1 - Math.abs(noise(x, y) * 2 - 1);
      sum += n * n * amp;
      x = x * 2.07 + 5.3;
      y = y * 2.03 + 3.1;
      amp *= 0.5;
    }
    return sum / (1 - amp * 2);
  };

  /* ---------- Colour ---------- */
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const u = t < 0 ? 0 : t > 1 ? 1 : t;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  };
  const ramp = (stops, t) => {
    let i = 1;
    while (i < stops.length - 1 && t > stops[i][0]) i++;
    const [p, a] = stops[i - 1], [q, b] = stops[i];
    return mix(rgb(a), rgb(b), (t - p) / (q - p));
  };
  const smooth = (a, b, t) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const P = ice
    ? {
        sky: [[0, "#04102e"], [0.3, "#082a6c"], [0.62, "#1369b4"], [0.82, "#42b8d6"], [0.93, "#b4e6e4"], [1, "#f2d9c4"]],
        aurora: "#46f0b8", cloudLit: "#e8fbff", cloudShade: "#3f6fae", cloudWarm: "#ffc9a8",
        rockDark: "#0c1a3a", rockLit: "#6f93c4", snow: "#f4fbff", snowShade: "#86aede", haze: "#6fa9d0",
        deep: "#0a1c44", floor: "#050d24", planet: ["#f0fbff", "#86c4ee", "#2a5aa0", "#0c1d4a"], ring: "#d8f0ff", sun: "#ffd2ac",
      }
    : {
        sky: [[0, "#05041a"], [0.3, "#140f48"], [0.6, "#34217c"], [0.82, "#4a58a8"], [0.93, "#58c2bc"], [1, "#c9a4e0"]],
        aurora: "#9a63ff", cloudLit: "#cfb6ff", cloudShade: "#2a2268", cloudWarm: "#5ff0d8",
        rockDark: "#0b0824", rockLit: "#4a3f8e", snow: "#a9d8f4", snowShade: "#4a4fa6", haze: "#4c46a0",
        deep: "#130e40", floor: "#060516", planet: ["#f3e8ff", "#ab86ee", "#4a2f9a", "#140c3c"], ring: "#d3c0ff", sun: "#62f2d6",
      };
  const C = Object.fromEntries(Object.entries(P).filter(([, v]) => typeof v === "string").map(([k, v]) => [k, rgb(v)]));

  /* ---------- Sky, aurora and cirrus ---------- */
  const image = c.createImageData(W, H);
  const data = image.data;
  const put = (i, col) => {
    data[i] = col[0];
    data[i + 1] = col[1];
    data[i + 2] = col[2];
    data[i + 3] = 255;
  };
  const sunX = ice ? 1560 : 380;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let col = ramp(P.sky, Math.min(1, y / (HZ + 70)));
      const dx = (x - sunX) / 700, dy = (y - HZ) / 260;
      col = mix(col, C.sun, Math.max(0, 1 - dx * dx - dy * dy) ** 2 * 0.75);
      if (y < HZ) {
        const bend = y + (fbm(x * 0.0021, 3.1) - 0.5) * 420;
        for (const [base, width, power] of [[150, 90, 0.42], [300, 60, 0.26]]) {
          const d = (bend - base - (ice ? 0 : 40)) / width;
          if (d > -3 && d < 1.2) {
            const curtain = 0.45 + 0.9 * fbm(x * 0.024, y * 0.0035, 4);
            const a = d < 0 ? Math.exp(-d * d * 0.55) : Math.max(0, 1 - d * d);
            col = mix(col, C.aurora, a * curtain * fbm(x * 0.0032 + base, 1.3, 3) * power);
          }
        }
        const wisp = fbm(x * 0.0035 + fbm(x * 0.006, y * 0.012) * 2.4, y * 0.022 + x * 0.004);
        col = mix(col, C.cloudLit, smooth(0.6, 0.86, wisp) * 0.55 * smooth(40, 220, y));
      }
      put((y * W + x) * 4, col);
    }
  c.putImageData(image, 0, 0);

  const glow = (x, y, r, color, alpha = 1) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const [a, b, d] = rgb(color);
    g.addColorStop(0, `rgba(${a},${b},${d},${alpha})`);
    g.addColorStop(1, `rgba(${a},${b},${d},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 900; i++) {
    const y = rnd() ** 1.6 * HZ * 0.8, x = rnd() * W, big = rnd() < 0.035;
    c.fillStyle = `rgba(230,242,255,${(1 - y / HZ) * (0.3 + rnd() * 0.7)})`;
    c.fillRect(x, y, big ? 2.5 : 1.4, big ? 2.5 : 1.4);
    if (big && rnd() < 0.4) glow(x, y, 9, "#bfe4ff", 0.45);
  }

  /* ---------- Ringed planet ---------- */
  const px = 1330, py = 205, pr = 205, tilt = -0.36, cos = Math.cos(tilt), sin = Math.sin(tilt);
  glow(px, py, pr * 1.55, ice ? "#8fd6ff" : "#a585ff", 0.45);
  const box = { x: px - 430, y: 0, w: 860, h: py + 260 };
  const planet = c.getImageData(box.x, box.y, box.w, box.h);
  for (let j = 0; j < box.h; j++)
    for (let i = 0; i < box.w; i++) {
      const x = box.x + i, y = box.y + j, k = (j * box.w + i) * 4;
      let col = [planet.data[k], planet.data[k + 1], planet.data[k + 2]];
      const nx = (x - px) / pr, ny = (y - py) / pr, rr = nx * nx + ny * ny;
      const u = ((x - px) * cos + (y - py) * sin) / pr, v = (-(x - px) * sin + (y - py) * cos) / pr;
      const ringR = Math.hypot(u, v / 0.19);
      const ringA = ringR > 1.3 && ringR < 2.05 ? smooth(1.3, 1.36, ringR) * smooth(2.05, 1.96, ringR) * smooth(0.34, 0.72, fbm(ringR * 26, 0.5, 4)) : 0;
      if (rr < 1.03) {
        const nz = Math.sqrt(Math.max(0, 1 - rr));
        const light = Math.max(0, -nx * 0.66 - ny * 0.5 + nz * 0.56);
        const lat = v * 3.4 + fbm(u * 2.2, v * 7, 5) * 1.5;
        const band = fbm(lat * 2.6, 4.2, 4);
        let body = ramp([[0, P.planet[3]], [0.28, P.planet[2]], [0.64, P.planet[1]], [1, P.planet[0]]], light * 0.92 + (band - 0.5) * 0.5);
        body = mix(body, rgb(P.planet[0]), smooth(0.56, 0.82, fbm(u * 3 + 8, v * 8, 5)) * light * 0.6);
        body = mix(body, rgb(P.ring), (1 - nz) ** 3 * 0.85);
        col = mix(col, body, smooth(1.012, 0.99, Math.sqrt(rr)));
      }
      if (ringA > 0 && (v > 0 || rr >= 1)) col = mix(col, C.ring, ringA * (v > 0 ? 0.78 : 0.5));
      planet.data[k] = col[0];
      planet.data[k + 1] = col[1];
      planet.data[k + 2] = col[2];
    }
  c.putImageData(planet, box.x, box.y);

  /* ---------- Terrain ---------- */
  /** One painted mountain mass. `top(x)` is its skyline; light comes from the sun side. */
  function range({ top, haze, detail, snow, mist, bottom = H }) {
    const layer = c.getImageData(0, 0, W, H);
    const d = layer.data;
    const side = sunX > W / 2 ? 1 : -1;
    for (let x = 0; x < W; x++) {
      const edge = top(x);
      if (edge >= H) continue;
      const slope = (top(x + 4) - top(x - 4)) / 8;
      for (let y = Math.max(0, Math.floor(edge)); y < bottom; y++) {
        const i = (y * W + x) * 4;
        const depth = y - edge;
        // Gullies run down from the ridge and lean with the slope.
        const warp = fbm(x * 0.008, y * 0.008, 3) * 90;
        const gx = (x + warp - slope * depth * 0.7) * 0.0125 * detail;
        const gy = (y + warp * 0.8) * 0.0085 * detail;
        const g0 = ridged(gx, gy), g1 = ridged(gx + 0.09, gy);
        const facing = Math.max(-1, Math.min(1, (g1 - g0) * 7 * side + slope * side * 0.35));
        const lit = smooth(-0.35, 0.55, facing);
        let col = mix(C.rockDark, C.rockLit, lit * 0.9 + (fbm(x * 0.05, y * 0.07, 3) - 0.5) * 0.45);
        const cover = smooth(0.52, 0.66, ridged(gx * 1.6 + 3, gy * 1.9, 4) + snow - depth * 0.0024 + (fbm(x * 0.03, y * 0.03, 3) - 0.5) * 0.5);
        col = mix(col, mix(C.snowShade, C.snow, lit), cover);
        const rim = smooth(7, 0, depth);
        col = mix(col, facing > -0.1 ? C.sun : C.snowShade, rim * (0.25 + lit * 0.5));
        // Atmosphere: more haze with distance and towards the cloud floor.
        col = mix(col, C.haze, haze + smooth(0, mist, depth) * (0.55 - haze * 0.3));
        col = mix(col, C.floor, smooth(720, 1000, y));
        const a = Math.min(1, y - edge + 1);
        d[i] += (col[0] - d[i]) * a;
        d[i + 1] += (col[1] - d[i + 1]) * a;
        d[i + 2] += (col[2] - d[i + 2]) * a;
      }
    }
    c.putImageData(layer, 0, 0);
  }

  /** Volumetric looking cloud banks: warped density, lit from above and from the sun side. */
  function clouds(banks, strength = 1) {
    const layer = c.getImageData(0, 0, W, H);
    const d = layer.data;
    const side = sunX > W / 2 ? 1 : -1;
    for (const [cx, cy, rx, ry, warm = 0] of banks) {
      const density = (x, y) => {
        const wx = fbm(x * 0.011, y * 0.015, 4) - 0.5, wy = fbm(x * 0.012 + 40, y * 0.016, 4) - 0.5;
        const ex = (x - cx) / rx + wx * 1.1, ey = (y - cy) / ry + wy * 1.7;
        return 1 - ex * ex - ey * ey + (fbm(x * 0.024 + wx * 3, y * 0.032 + wy * 3, 5) - 0.5) * 1.5;
      };
      for (let y = Math.max(0, cy - ry * 2) | 0; y < Math.min(H, cy + ry * 2); y++)
        for (let x = Math.max(0, cx - rx * 1.6) | 0; x < Math.min(W, cx + rx * 1.6); x++) {
          const here = density(x, y);
          if (here <= 0) continue;
          const lit = smooth(-0.25, 0.55, here - density(x + 16 * side, y - 20));
          let col = mix(C.cloudShade, C.cloudLit, lit);
          col = mix(col, C.cloudWarm, warm * lit);
          col = mix(col, C.floor, smooth(700, 990, y));
          const a = smooth(0, 0.75, here) * strength;
          const i = (y * W + x) * 4;
          d[i] += (col[0] - d[i]) * a;
          d[i + 1] += (col[1] - d[i + 1]) * a;
          d[i + 2] += (col[2] - d[i + 2]) * a;
        }
    }
    c.putImageData(layer, 0, 0);
  }

  const peaks = (base, amp, freq, shift, shape = () => 1) => (x) =>
    base - amp * shape(x) * (ridged(x * freq + shift, shift * 0.37, 6) * 1.5 - 0.25);
  const wall = (x0, y0, x1, y1) => (x) => {
    const t = (x - x0) / (x1 - x0);
    if (t < 0) return y0 - (ridged(x * 0.012, 7.7, 5) - 0.5) * 120;
    const rough = (ridged(x * 0.009, 2.2 + (x0 > 0 ? 4 : 0), 6) - 0.45) * 190;
    // Past the foot the slope keeps falling away, so no mass ends in a straight cut.
    if (t > 1) return y1 + (x - x1) * 1.6 - rough * 0.5;
    return y0 + (y1 - y0) * t ** 1.5 - rough * (1 - t * 0.5);
  };

  /* ---------- Architecture ---------- */
  const css = (col, a = 1) => `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${a})`;
  const lamp = ice ? "#ffb347" : "#4dffe0";
  const accent = ice ? "#ffb347" : "#b985ff";
  /** Slender white tower with shaded faces, decks, windows and a beacon. */
  function tower(x, y, h, w, fade = 0) {
    const body = mix(rgb(ice ? "#eef7ff" : "#8f86d8"), C.haze, fade);
    const shadow = mix(rgb(ice ? "#4d6fa8" : "#241c58"), C.haze, fade);
    const face = (pts, col) => {
      c.beginPath();
      pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
      c.fillStyle = css(col);
      c.fill();
    };
    const sunRight = sunX > W / 2;
    face([[x - w, y], [x - w * 0.34, y - h], [x, y - h * 1.04], [x, y]], sunRight ? shadow : body);
    face([[x, y], [x, y - h * 1.04], [x + w * 0.34, y - h], [x + w, y]], sunRight ? body : shadow);
    for (const [level, size] of [[0.3, 2.4], [0.58, 1.8], [0.82, 1.2]]) {
      const ly = y - h * level, lw = w * size;
      c.fillStyle = css(shadow);
      c.beginPath();
      c.ellipse(x, ly + w * 0.16, lw, w * 0.26, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = css(body);
      c.beginPath();
      c.ellipse(x, ly, lw, w * 0.22, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = css(rgb(accent), 1 - fade);
      c.lineWidth = Math.max(1.2, w * 0.1);
      c.beginPath();
      c.ellipse(x, ly + w * 0.2, lw * 0.95, w * 0.2, 0, 0, Math.PI);
      c.stroke();
    }
    c.fillStyle = css(rgb(lamp), 1 - fade * 0.6);
    for (let i = 0; i < h / 9; i++) c.fillRect(x - w * 0.3 + rnd() * w * 0.55, y - 8 - rnd() * h * 0.9, 2, 3 + rnd() * 3);
    c.fillStyle = css(body);
    c.fillRect(x - 1.2, y - h * 1.04 - h * 0.28, 2.4, h * 0.28);
    glow(x, y - h * 1.32, 10 + w * 0.6, lamp, 0.95);
  }
  function halo(x, y, rx, ry, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.stroke();
  }
  function bridge(x0, y0, cx, cy, x1, y1) {
    const point = (t) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1];
    for (let i = 1; i < 9; i++) {
      const [x, y] = point(i / 9);
      const g = c.createLinearGradient(0, y, 0, y + 150);
      g.addColorStop(0, css(rgb(ice ? "#cfe8ff" : "#7a6fd0"), 0.85));
      g.addColorStop(1, css(C.haze, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - 7, y);
      c.lineTo(x + 7, y);
      c.lineTo(x + 1.2, y + 24);
      c.lineTo(x + 1.2, y + 150);
      c.lineTo(x - 1.2, y + 150);
      c.lineTo(x - 1.2, y + 24);
      c.fill();
    }
    for (const [dy, col, width] of [[4, ice ? "#3f66a0" : "#1d1650", 7], [0, ice ? "#eef8ff" : "#9c90ea", 4], [-2, lamp, 1.2]]) {
      c.strokeStyle = col;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x0, y0 + dy);
      c.quadraticCurveTo(cx, cy + dy, x1, y1 + dy);
      c.stroke();
    }
  }
  /** Floating rock with an outpost on top. */
  function island(x, y, w, fade) {
    const col = mix(C.rockDark, C.haze, fade);
    c.beginPath();
    c.moveTo(x - w, y);
    for (let i = 0; i <= 10; i++) {
      const u = -1 + i / 5;
      c.lineTo(x + u * w, y + (1 - u * u) * w * (1.6 + rnd() * 1.4));
    }
    c.lineTo(x + w, y);
    c.fillStyle = css(col);
    c.fill();
    c.fillStyle = css(mix(C.snow, C.haze, fade));
    c.beginPath();
    c.ellipse(x, y, w * 1.02, w * 0.16, 0, 0, Math.PI * 2);
    c.fill();
    tower(x - w * 0.3, y, w * 1.5, w * 0.16, fade);
    tower(x + w * 0.35, y, w * 0.9, w * 0.12, fade);
  }
  /** Translucent crystal shards (ice world). */
  function crystals(x, y, scale) {
    for (let i = 0; i < 7; i++) {
      const h = scale * (0.4 + rnd()), w = h * 0.14, lean = (rnd() - 0.5) * h * 0.7, bx = x + (rnd() - 0.5) * scale;
      for (const [s, a, b] of [[-1, "#e9fdff", "#3fa8d8"], [1, "#69d8ee", "#153a70"]]) {
        const g = c.createLinearGradient(0, y - h, 0, y);
        g.addColorStop(0, a);
        g.addColorStop(1, b);
        c.fillStyle = g;
        c.globalAlpha = 0.93;
        c.beginPath();
        c.moveTo(bx + lean, y - h);
        c.lineTo(bx + s * w + lean * 0.3, y - h * 0.3);
        c.lineTo(bx + s * w * 0.7, y);
        c.lineTo(bx, y);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    glow(x, y - scale * 0.4, scale, "#5ff0ff", 0.25);
  }

  /* ---------- Composition ---------- */
  range({ top: peaks(575, 110, 0.0042, 11, (x) => 0.65 + Math.abs(x - 960) / 1400), haze: 0.58, detail: 2.4, snow: 0.16, mist: 70 });
  clouds([[240, 588, 340, 34], [760, 600, 300, 30], [1220, 592, 380, 34], [1750, 584, 300, 38]], 0.85);

  // The landmark on the horizon: an ice citadel or the reactor.
  const lx = 640, ly = 578;
  range({ top: (x) => (Math.abs(x - lx) < 190 ? ly + 6 + Math.abs(x - lx) ** 2 / 420 - ridged(x * 0.03, 5) * 26 : H), haze: 0.34, detail: 2.2, snow: 0.12, mist: 80, bottom: 700 });
  if (ice) {
    for (const [dx, h, w] of [[-92, 70, 8], [-48, 118, 11], [0, 182, 17], [42, 108, 10], [96, 62, 8]]) tower(lx + dx, ly + 10, h, w, 0.16);
    halo(lx, ly - 132, 122, 17, "rgba(225,246,255,.92)", 6);
    halo(lx, ly - 128, 122, 17, "rgba(80,140,200,.7)", 2);
  } else {
    glow(lx, ly - 90, 210, "#46ffd8", 0.55);
    for (const [dx, h, w] of [[-104, 78, 9], [-58, 104, 11], [58, 112, 12], [112, 72, 9]]) tower(lx + dx, ly + 10, h, w, 0.14);
    const beam = c.createLinearGradient(lx - 16, 0, lx + 16, 0);
    beam.addColorStop(0, "rgba(90,255,225,0)");
    beam.addColorStop(0.5, "rgba(220,255,250,.95)");
    beam.addColorStop(1, "rgba(90,255,225,0)");
    c.fillStyle = beam;
    c.fillRect(lx - 16, 60, 32, ly - 150);
    tower(lx, ly + 12, 150, 26, 0.08);
    for (let i = 0; i < 4; i++) halo(lx, ly - 70 - i * 44, 120 - i * 20, 20 - i * 3, i % 2 ? "rgba(188,135,255,.95)" : "rgba(75,255,222,.95)", 4.5 - i * 0.6);
    glow(lx, ly - 158, 70, "#e8fffb", 0.9);
  }

  clouds([[560, 632, 320, 34], [900, 650, 260, 30], [1420, 636, 300, 32]], 0.8);
  bridge(716, 582, 1200, 700, 1640, 545);
  for (const [x, y, w, fade] of [[835, 688, 34, 0.32], [1090, 640, 20, 0.5], [1290, 706, 40, 0.26], [430, 735, 30, 0.22]]) island(x, y, w, fade);
  clouds([[980, 760, 420, 46], [360, 790, 300, 44], [1500, 770, 320, 52]], 0.72);

  // Side cliffs, far to near.
  const westCliff = wall(0, 318, 520, 830);
  const eastFace = wall(0, 300, 540, 830);
  const eastCliff = (x) => (x > 1150 ? eastFace(W - x) : H);
  range({ top: westCliff, haze: 0.14, detail: 1.35, snow: 0.2, mist: 420 });
  range({ top: eastCliff, haze: 0.14, detail: 1.35, snow: 0.2, mist: 420 });
  for (const [x, h, w] of [[118, 190, 15], [235, 240, 19], [345, 120, 10], [1705, 260, 20], [1590, 150, 12], [1835, 170, 14]]) {
    const cliff = x < 960 ? westCliff : eastCliff;
    // Stand on the lowest point under the deck so the base is bedded in the rock.
    const y = Math.max(cliff(x - w), cliff(x), cliff(x + w)) + 6;
    tower(x, y, h, w, 0.04);
    range({ top: (px2) => (Math.abs(px2 - x) < w * 3 ? y - 9 + ((px2 - x) / (w * 3)) ** 2 * 30 - ridged(px2 * 0.08, 3, 4) * 14 : H), haze: 0.16, detail: 2.6, snow: 0.3, mist: 120, bottom: Math.min(H, y + 40) });
  }
  if (ice) {
    crystals(440, westCliff(440) + 60, 130);
    crystals(1490, eastCliff(1490) + 60, 150);
  } else
    for (const [x, y] of [[176, westCliff(176) + 70], [1760, eastCliff(1760) + 90]]) {
      glow(x, y, 120, "#4dffe0", 0.3);
      for (let i = 0; i < 3; i++) halo(x, y - i * 34, 74 - i * 16, 15 - i * 3, i % 2 ? "#b985ff" : "#4dffe0", 4);
      tower(x, y + 20, 130, 18, 0.05);
    }
  clouds([[90, 790, 340, 76, ice ? 0 : 0.25], [1830, 700, 270, 86, ice ? 0.85 : 0.2], [1720, 855, 330, 74, ice ? 0.6 : 0.1], [1800, 420, 210, 58, ice ? 0.8 : 0.15]], 0.9);
  range({ top: wall(0, 640, 330, 1010), haze: 0, detail: 1, snow: 0.14, mist: 520 });
  range({ top: (x) => (x > 1570 ? wall(0, 610, 350, 1010)(W - x) : H), haze: 0, detail: 1, snow: 0.14, mist: 520 });
  clouds([[200, 940, 420, 66], [1700, 960, 420, 70], [960, 930, 520, 50]], 0.34);

  /* ---------- Finish ---------- */
  const last = c.getImageData(0, 0, W, H);
  const d = last.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const floor = smooth(760, 1060, y);
      const left = Math.max(0, 1 - x / 640) * 0.34 * smooth(0, 200, y);
      const grain = (at(x * 7, y * 13) - 0.5) * 5;
      for (let k = 0; k < 3; k++) {
        const v = d[i + k] + (C.floor[k] - d[i + k]) * Math.min(1, floor * 0.92 + left);
        d[i + k] = v + grain;
      }
    }
  c.putImageData(last, 0, 0);
  return canvas.toDataURL("image/webp", 0.88);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
try {
  const page = await browser.newPage();
  for (const [theme, file] of [["is", "isklyftan"], ["natt", "nattreaktorn"]]) {
    const url = await page.evaluate(paint, theme);
    await writeFile(new URL(`../public/art/${file}.webp`, import.meta.url), Buffer.from(url.split(",")[1], "base64"));
    console.log("public/art/" + file + ".webp");
  }
} finally {
  await browser.close();
}
