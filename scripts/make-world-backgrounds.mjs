/**
 * Deterministic painter for the Vulkanen, Djungeln, Rymden, Öknen and Godislandet backdrops (no image service).
 * Run: node scripts/make-world-backgrounds.mjs   (CHROME_PATH selects the browser)
 * Output: public/art/*.webp, 1920x1080. Calm lower third behind the interface.
 */
import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";

function paint(world) {
  const W = 1920, H = 1080, HZ = 560;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  let seed = { lava: 1313, djungel: 808, rymd: 2112, oken: 4141, godis: 777 }[world];
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const table = Float32Array.from({ length: 65536 }, rnd);
  const at = (x, y) => table[((y & 255) << 8) | (x & 255)];
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), d = at(xi, yi + 1), e = at(xi + 1, yi + 1);
    return a + (b - a) * u + (d - a + (a - b - d + e) * u) * v;
  };
  const fbm = (x, y, oct = 5) => {
    let sum = 0, amp = 0.5;
    for (let o = 0; o < oct; o++) { sum += noise(x, y) * amp; x = x * 2.03 + 17.1; y = y * 2.01 + 9.7; amp *= 0.5; }
    return sum / (1 - amp * 2);
  };
  const smooth = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const css = (hex, a = 1) => `rgba(${rgb(hex).join()},${a})`;

  const P = {
    lava: { sky: ["#12040f", "#3a0b1e", "#8a1f1c", "#e2622a", "#ffb25a"], cloud: "#2a0f1c", lit: "#ff8a3c", ridges: ["#4a1520", "#2e0d18", "#18070f"], floor: "#0d040a" },
    djungel: { sky: ["#04201f", "#0b4a48", "#2a8a6e", "#9bd68a", "#f4efb0"], cloud: "#1d6a5c", lit: "#d9ffc0", ridges: ["#1c5a48", "#0f3a30", "#07231e"], floor: "#04140f" },
    rymd: { sky: ["#02020c", "#070a22", "#141450", "#2c1f6e", "#4a2a86"], cloud: "#5a2ea0", lit: "#48d8ff", ridges: ["#2a2660", "#181540", "#0b0a22"], floor: "#05040f" },
    oken: { sky: ["#1b1140", "#5a2a6a", "#c2546a", "#ff9a56", "#ffe09a"], cloud: "#8a3c62", lit: "#ffc27a", ridges: ["#a85a40", "#7a3a30", "#4a2222"], floor: "#1e0d10" },
    godis: { sky: ["#3a1c6e", "#8a3fb0", "#e86ab8", "#ffb0d0", "#ffe6c8"], cloud: "#f48ac8", lit: "#fff0fa", ridges: ["#d0609c", "#8a4aa8", "#4a2a70"], floor: "#1c0c2c" },
  }[world];

  const sky = c.createLinearGradient(0, 0, 0, HZ + 90);
  P.sky.forEach((s, i) => sky.addColorStop(i / (P.sky.length - 1), s));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);

  const glow = (x, y, r, color, alpha = 1) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(color, alpha)); g.addColorStop(1, css(color, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const stars = (n, maxY) => {
    for (let i = 0; i < n; i++) {
      const y = rnd() ** 1.4 * maxY, x = rnd() * W, big = rnd() < 0.04;
      c.fillStyle = `rgba(232,240,255,${0.25 + rnd() * 0.75})`;
      c.fillRect(x, y, big ? 2.6 : 1.3, big ? 2.6 : 1.3);
      if (big && rnd() < 0.5) glow(x, y, 11, "#bfe4ff", 0.5);
    }
  };
  /** Soft warped cloud or nebula layer. */
  const clouds = (color, lit, top, bottom, strength, stretch) => {
    const layer = c.getImageData(0, 0, W, H), d = layer.data, a = rgb(color), b = rgb(lit);
    for (let y = top; y < bottom; y++)
      for (let x = 0; x < W; x++) {
        const wx = fbm(x * 0.004, y * 0.006, 4) * 3;
        const n = fbm(x * 0.0035 + wx, y * 0.0035 * stretch + wx * 0.4, 5);
        const k = smooth(0.48, 0.8, n) * strength * smooth(top, top + 120, y) * smooth(bottom, bottom - 140, y);
        if (k <= 0) continue;
        const l = smooth(0.55, 0.85, fbm(x * 0.008 + wx, y * 0.012, 4));
        const i = (y * W + x) * 4;
        for (let j = 0; j < 3; j++) d[i + j] += (a[j] + (b[j] - a[j]) * l - d[i + j]) * k;
      }
    c.putImageData(layer, 0, 0);
  };
  const planet = (x, y, r, light, dark, ring) => {
    glow(x, y, r * 1.6, light, 0.35);
    const g = c.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.1, x, y, r);
    g.addColorStop(0, light); g.addColorStop(1, dark);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
    for (let i = 0; i < 9; i++) {
      c.fillStyle = css(i % 2 ? light : dark, 0.14 + rnd() * 0.16);
      c.beginPath(); c.ellipse(x, y - r + (i + rnd()) * (r / 4.5), r * 1.1, r * (0.03 + rnd() * 0.06), -0.3, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    if (ring) for (const [rx, w, al] of [[1.55, 16, 0.7], [1.8, 7, 0.5], [1.95, 3, 0.35]]) {
      c.strokeStyle = css(ring, al); c.lineWidth = w;
      c.beginPath(); c.ellipse(x, y, r * rx, r * rx * 0.2, -0.3, -0.12, Math.PI + 0.12); c.stroke();
    }
  };
  /** A jagged ridge line filled to the bottom. */
  const ridge = (base, amp, freq, shift, color, rim) => {
    const top = (x) => base - amp * (fbm(x * freq + shift, shift * 0.3, 6) * 1.7 - 0.45);
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 3) c.lineTo(x, top(x));
    c.lineTo(W, H);
    const g = c.createLinearGradient(0, base - amp, 0, H);
    g.addColorStop(0, color); g.addColorStop(1, P.floor);
    c.fillStyle = g; c.fill();
    if (rim) { c.beginPath(); for (let x = 0; x <= W; x += 3) x ? c.lineTo(x, top(x)) : c.moveTo(x, top(x)); c.strokeStyle = css(rim, 0.55); c.lineWidth = 2; c.stroke(); }
    return top;
  };

  if (world === "lava") {
    stars(220, 260);
    clouds(P.cloud, P.lit, 40, HZ, 0.85, 3);
    // Two volcanoes with glowing craters, lava rivers and smoke.
    for (const [x, y, w, h] of [[1420, 650, 520, 330], [430, 640, 360, 200]]) {
      glow(x, y - h, w * 0.55, "#ff7a1f", 0.75);
      c.fillStyle = "#1c0810";
      c.beginPath(); c.moveTo(x - w, y + 60);
      c.quadraticCurveTo(x - w * 0.3, y - h * 0.35, x - w * 0.13, y - h);
      c.lineTo(x + w * 0.13, y - h);
      c.quadraticCurveTo(x + w * 0.3, y - h * 0.35, x + w, y + 60); c.fill();
      c.fillStyle = "#ffd36a"; c.beginPath(); c.ellipse(x, y - h, w * 0.125, h * 0.035, 0, 0, Math.PI * 2); c.fill();
      for (let k = 0; k < 6; k++) {
        let px = x + (rnd() - 0.5) * w * 0.2, py = y - h;
        c.strokeStyle = css(k % 2 ? "#ff8a2a" : "#ffc14d", 0.9); c.lineWidth = 2 + rnd() * 4;
        c.beginPath(); c.moveTo(px, py);
        const lean = (px - x) * 0.12 + (rnd() - 0.5) * 16;
        while (py < y - h * (0.1 + rnd() * 0.4)) { px += lean + (rnd() - 0.5) * 22; py += 26; c.lineTo(px, py); }
        c.stroke();
      }
      for (let k = 0; k < 26; k++) glow(x + (rnd() - 0.3) * k * 13, y - h - 20 - k * 11, 30 + k * 4, k < 6 ? "#8a2a1a" : "#2a101c", 0.5);
      for (let k = 0; k < 70; k++) glow(x + (rnd() - 0.5) * w * 0.5, y - h - rnd() * 170, 2 + rnd() * 4, "#ffd080", 0.9);
    }
    ridge(720, 150, 0.006, 3, P.ridges[0], "#ff6a2a");
    ridge(830, 130, 0.008, 9, P.ridges[1], "#d8481e");
    for (let i = 0; i < 16; i++) glow(rnd() * W, 800 + rnd() * 120, 30 + rnd() * 60, "#ff5a14", 0.3);
    ridge(950, 90, 0.011, 21, P.ridges[2]);
  } else if (world === "djungel") {
    glow(1400, 420, 520, "#fff2a8", 0.6);
    c.fillStyle = "#fff6c4"; c.beginPath(); c.arc(1400, 400, 74, 0, Math.PI * 2); c.fill();
    clouds(P.cloud, P.lit, 20, HZ, 0.6, 3);
    // Stepped temples standing in the mist.
    const temple = (x, y, s, color) => {
      c.fillStyle = color;
      for (let i = 0; i < 6; i++) c.fillRect(x - (130 - i * 19) * s, y - (i + 1) * 34 * s, (260 - i * 38) * s, 35 * s);
      c.fillRect(x - 26 * s, y - 250 * s, 52 * s, 50 * s);
      c.fillStyle = "#ffe58a"; c.fillRect(x - 9 * s, y - 232 * s, 18 * s, 30 * s);
      c.fillStyle = css("#d9ffc0", 0.25); c.fillRect(x - 12 * s, y - 200 * s, 24 * s, 200 * s);
    };
    ridge(640, 170, 0.005, 2, "#3a8a6c", "#c8ffb0");
    temple(520, 660, 1.15, "#21604c");
    temple(1590, 690, 0.8, "#1c5443");
    for (let i = 0; i < 9; i++) glow(rnd() * W, 640 + rnd() * 80, 180 + rnd() * 160, "#bfeccc", 0.2);
    ridge(760, 150, 0.009, 7, P.ridges[0], "#8fe39a");
    // A waterfall.
    for (let i = 0; i < 60; i++) { c.fillStyle = css("#d8fff4", 0.1 + rnd() * 0.3); c.fillRect(980 + rnd() * 46, 700 + rnd() * 40, 2 + rnd() * 3, 120 + rnd() * 140); }
    glow(1002, 930, 120, "#d8fff4", 0.4);
    const canopy = (base, amp, color, light, n) => {
      ridge(base, amp, 0.007, n * 5, color);
      for (let i = 0; i < 520; i++) {
        const x = rnd() * W, y = base - amp * (fbm(x * 0.007 + n * 5, n * 1.5, 6) * 1.7 - 0.45) + rnd() * 50, r = 8 + rnd() * 26;
        c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, r * 0.72, rnd() - 0.5, 0, Math.PI * 2); c.fill();
        if (rnd() < 0.25) { c.fillStyle = css(light, 0.35); c.beginPath(); c.ellipse(x - r * 0.2, y - r * 0.35, r * 0.6, r * 0.25, rnd() - 0.5, 0, Math.PI * 2); c.fill(); }
      }
    };
    canopy(880, 100, P.ridges[1], "#7fd07a", 2);
    canopy(980, 80, P.ridges[2], "#3f9a5c", 3);
    // Palms framing both sides.
    for (const [x, y, s, lean] of [[120, 900, 1.3, 0.25], [1815, 880, 1.5, -0.3], [280, 960, 0.9, -0.1]]) {
      const tx = x + lean * 300 * s, ty = y - 420 * s;
      c.strokeStyle = "#06201a"; c.lineWidth = 18 * s; c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x, y - 200 * s, tx, ty); c.stroke();
      for (let k = 0; k < 9; k++) {
        const a = (k / 8) * Math.PI * 1.5 - Math.PI * 1.25;
        c.fillStyle = k % 2 ? "#0a3325" : "#06261c";
        c.beginPath(); c.moveTo(tx, ty);
        c.quadraticCurveTo(tx + Math.cos(a) * 130 * s, ty + Math.sin(a) * 130 * s - 40 * s, tx + Math.cos(a) * 210 * s, ty + Math.sin(a) * 120 * s + 60 * s);
        c.quadraticCurveTo(tx + Math.cos(a) * 110 * s, ty + Math.sin(a) * 90 * s + 10 * s, tx, ty); c.fill();
      }
    }
    for (let i = 0; i < 80; i++) glow(rnd() * W, 500 + rnd() * 450, 3 + rnd() * 5, "#eaff8a", 0.8);
  } else if (world === "oken") {
    stars(160, 220);
    glow(1360, 500, 620, "#ffd27a", 0.7);
    c.fillStyle = "#fff0c0"; c.beginPath(); c.arc(1360, 500, 120, 0, Math.PI * 2); c.fill();
    clouds(P.cloud, P.lit, 120, HZ, 0.55, 4);
    // Flat-topped mesas with banded sides.
    const mesa = (x, y, w, h, color) => {
      c.fillStyle = color; c.beginPath(); c.moveTo(x - w * 0.75, y);
      c.lineTo(x - w * 0.5, y - h * 0.35); c.lineTo(x - w * 0.42, y - h); c.lineTo(x + w * 0.4, y - h); c.lineTo(x + w * 0.52, y - h * 0.4); c.lineTo(x + w * 0.8, y); c.fill();
      for (let k = 1; k < 7; k++) { c.fillStyle = css(k % 2 ? "#ffb27a" : "#3a1420", 0.16); c.fillRect(x - w * 0.43, y - h + k * h * 0.09, w * 0.84, 4 + rnd() * 6); }
    };
    mesa(420, 700, 380, 250, "#7a3450"); mesa(720, 690, 160, 170, "#8a3e54"); mesa(1650, 700, 300, 210, "#6e2e4a");
    for (let i = 0; i < 8; i++) glow(rnd() * W, 660 + rnd() * 60, 180 + rnd() * 160, "#ffb27a", 0.2);
    // A stepped pyramid far off.
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? "#9a4c48" : "#8a4242"; c.fillRect(1040 - (150 - i * 16), 690 - (i + 1) * 22, 300 - i * 32, 23); }
    ridge(720, 100, 0.0028, 4, P.ridges[0], "#ffd08a");
    ridge(830, 110, 0.0035, 11, P.ridges[1], "#ff9a5a");
    ridge(950, 80, 0.005, 17, P.ridges[2], "#d8764a");
    const cactus = (x, y, s) => {
      c.strokeStyle = "#16100f"; c.lineCap = "round"; c.lineWidth = 34 * s;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 230 * s); c.stroke();
      c.lineWidth = 24 * s;
      c.beginPath(); c.moveTo(x, y - 90 * s); c.lineTo(x - 62 * s, y - 90 * s); c.lineTo(x - 62 * s, y - 165 * s); c.stroke();
      c.beginPath(); c.moveTo(x, y - 125 * s); c.lineTo(x + 58 * s, y - 125 * s); c.lineTo(x + 58 * s, y - 195 * s); c.stroke();
    };
    cactus(150, 960, 1.4); cactus(1790, 940, 1.7); cactus(1620, 1000, 0.9);
  } else if (world === "godis") {
    stars(260, 300);
    // A rainbow behind everything.
    ["#ff5a7a", "#ffa04a", "#ffe45a", "#6ae07a", "#4ac0ff", "#9a6aff"].forEach((color, i) => {
      c.strokeStyle = css(color, 0.55); c.lineWidth = 26;
      c.beginPath(); c.arc(960, 900, 640 - i * 26, Math.PI, Math.PI * 2); c.stroke();
    });
    clouds(P.cloud, P.lit, 30, HZ + 40, 0.8, 2.2);
    ridge(690, 150, 0.004, 6, P.ridges[0], "#fff0fa");
    const lollipop = (x, y, r, a, b) => {
      c.strokeStyle = "#f4e8f4"; c.lineWidth = r * 0.16; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - r * 2.6); c.stroke();
      const cy = y - r * 2.9;
      glow(x, cy, r * 1.9, a, 0.35);
      c.fillStyle = a; c.beginPath(); c.arc(x, cy, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = b; c.lineWidth = r * 0.2; c.beginPath();
      for (let t = 0; t < 1; t += 0.01) { const q = t * Math.PI * 6, d = t * r * 0.86; t ? c.lineTo(x + Math.cos(q) * d, cy + Math.sin(q) * d) : c.moveTo(x, cy); }
      c.stroke();
    };
    lollipop(360, 760, 90, "#ff6aa8", "#fff0f6"); lollipop(560, 750, 52, "#5ad0ff", "#f0fbff"); lollipop(1500, 770, 110, "#a878ff", "#f6f0ff"); lollipop(1710, 750, 60, "#ffc84a", "#fff8e0");
    ridge(800, 120, 0.006, 13, P.ridges[1], "#ffc0e4");
    // Gumdrops and candy canes on the near hills.
    for (let i = 0; i < 34; i++) {
      const x = rnd() * W, y = 830 + rnd() * 110, r = 14 + rnd() * 30, col = ["#ff5a8a", "#5ae0c0", "#ffd24a", "#8a7aff"][i % 4];
      c.fillStyle = css(col, 0.75); c.beginPath(); c.ellipse(x, y, r, r * 1.25, 0, Math.PI, Math.PI * 2); c.fill();
      glow(x - r * 0.3, y - r * 0.8, r * 0.4, "#ffffff", 0.6);
    }
    ridge(960, 70, 0.008, 25, P.ridges[2]);
    for (const [x, y, s, dir] of [[130, 1010, 1.3, 1], [1800, 1000, 1.5, -1]]) {
      const cane = (color, dash) => { c.strokeStyle = color; c.lineWidth = 34 * s; c.setLineDash(dash); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 260 * s); c.arc(x + dir * 55 * s, y - 260 * s, 55 * s, dir > 0 ? Math.PI : 0, dir > 0 ? Math.PI * 2 : Math.PI, dir < 0); c.stroke(); c.setLineDash([]); };
      cane("#f8eaf4", []); cane("#e0366a", [30, 34]);
    }
  } else {
    clouds(P.cloud, P.lit, 0, 900, 0.75, 1.6);
    stars(1600, 900);
    planet(1390, 250, 185, "#ffd9a8", "#5a2a6a", "#ffe4c4");
    planet(520, 170, 62, "#a8f0ff", "#15366a");
    planet(880, 420, 26, "#e8e8f4", "#3a3a5a");
    // A comet.
    const tail = c.createLinearGradient(150, 440, 520, 300);
    tail.addColorStop(0, css("#8fe8ff", 0)); tail.addColorStop(1, css("#d8faff", 0.85));
    c.fillStyle = tail; c.beginPath(); c.moveTo(150, 450); c.lineTo(520, 294); c.lineTo(524, 308); c.fill();
    glow(522, 301, 30, "#ffffff", 1);
    // The curve of a world far below, then drifting rocks.
    glow(960, 1900, 1280, "#3ac8ff", 0.55);
    c.fillStyle = "#0c1238"; c.beginPath(); c.arc(960, 2500, 1750, 0, Math.PI * 2); c.fill();
    c.strokeStyle = css("#6ae0ff", 0.8); c.lineWidth = 4; c.beginPath(); c.arc(960, 2500, 1750, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 26; i++) {
      const x = i % 2 ? rnd() * 420 : W - rnd() * 420, y = 520 + rnd() * 320, r = 6 + rnd() ** 2 * 46;
      c.fillStyle = "#171336"; c.beginPath();
      for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, q = r * (0.65 + rnd() * 0.6); k ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7) : c.moveTo(x + q, y); }
      c.fill();
      c.strokeStyle = css("#b98cff", 0.5); c.lineWidth = 2; c.stroke();
    }
  }

  const last = c.getImageData(0, 0, W, H), d = last.data, floor = rgb(P.floor);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const k = Math.min(1, smooth(790, 1070, y) * 0.9 + Math.max(0, 1 - x / 640) * 0.3 * smooth(0, 200, y));
      const grain = (at(x * 7, y * 13) - 0.5) * 5;
      for (let j = 0; j < 3; j++) d[i + j] = d[i + j] + (floor[j] - d[i + j]) * k + grain;
    }
  c.putImageData(last, 0, 0);
  return canvas.toDataURL("image/webp", 0.88);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
try {
  const page = await browser.newPage();
  for (const [world, file] of [["lava", "vulkanen"], ["djungel", "djungeln"], ["rymd", "rymden"], ["oken", "oknen"], ["godis", "godislandet"]]) {
    const url = await page.evaluate(paint, world);
    await writeFile(new URL(`../public/art/${file}.webp`, import.meta.url), Buffer.from(url.split(",")[1], "base64"));
    console.log("public/art/" + file + ".webp");
  }
} finally {
  await browser.close();
}
