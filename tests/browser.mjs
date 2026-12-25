/** Shared browser helpers for the UI and end-to-end tests. */
import { ringsOf } from "../src/game/air.ts";
import { TRACKS as TYPED } from "../src/game/content.ts";
import { chromium, webkit } from "playwright-core";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { makeServer } from "../server/index.mjs";

export const TRACKS = JSON.parse(await readFile(new URL("../content/tracks.json", import.meta.url), "utf8"));

/** BASE_URL tests a running server (for example the container); otherwise one is started here. */
export async function server(host = "127.0.0.1") {
  if (process.env.BASE_URL) return { url: process.env.BASE_URL, port: Number(new URL(process.env.BASE_URL).port), close() {} };
  const app = makeServer();
  app.listen(0, host);
  await once(app, "listening");
  const port = app.address().port;
  return { url: "http://127.0.0.1:" + port, port, close: () => (app.closeAllConnections(), app.close()) };
}

export const launch = (engine = "chromium") =>
  engine === "webkit"
    ? webkit.launch()
    : chromium.launch({
        executablePath: process.env.CHROME_PATH || undefined,
        args: (process.env.CHROME_ARGS || "--enable-unsafe-swiftshader").split(" "),
      });

export async function open(browser, url, width, height, { profile = null, errors = [], touch } = {}) {
  const mobile = Math.min(width, height) < 500;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch ?? mobile, isMobile: (touch ?? mobile) && browser.browserType().name() === "chromium" });
  if (profile)
    await context.addInitScript((p) => {
      if (!localStorage.getItem("gg.profile.v1")) localStorage.setItem("gg.profile.v1", JSON.stringify(p));
    }, profile);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("request", (r) => {
    if (/^(https?|wss?):/.test(r.url()) && new URL(r.url()).host !== new URL(url).host) errors.push("extern begäran " + r.url());
  });
  await page.goto(url);
  await ready(page);
  return page;
}

export async function ready(page) {
  // Every shown part card has its picture: five for the car, three for the helicopter.
  await page.waitForFunction(() => window.gg && [...document.querySelectorAll(".part:not([hidden]) img")].length >= 3 && [...document.querySelectorAll(".part:not([hidden]) img")].every((i) => i.naturalWidth > 0));
  await page.evaluate(() => document.fonts.ready);
}

export const telemetry = (page) => page.evaluate(() => window.gg.telemetry());

/** Every visible control is large enough and really receives a tap; listed blocks do not overlap. */
export async function layoutProblems(page) {
  return page.evaluate(async () => {
    const out = [];
    const visible = (e) => {
      if (e.closest("[hidden]")) return false;
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return s.visibility !== "hidden" && s.display !== "none" && r.width > 0 && r.height > 0;
    };
    const name = (e) => e.getAttribute("aria-label") || e.id || e.textContent.trim().slice(0, 30) || e.className;
    const modal = document.querySelector("#modal:not([hidden])");
    const panel = document.querySelector("#panel:not([hidden])");
    let controls = [...document.querySelectorAll("button, input")].filter(visible);
    if (modal) controls = controls.filter((e) => modal.contains(e));
    else if (panel) controls = controls.filter((e) => panel.contains(e) || e.closest("#mountlayer"));
    for (const e of controls) {
      if (e.closest("#panelbody, #modal article")) e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect();
      const min = e.classList.contains("ctrl") ? 60 : 44;
      if (r.width < min - 0.5 || r.height < min - 0.5) out.push(`liten: ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      const x = r.left + r.width / 2,
        y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      // The open part chooser is a popup over the information column behind it.
      if (hit?.closest("#choose") && e.closest("#info")) continue;
      // So is the palette on small screens.
      if (document.body.classList.contains("palette") && !e.closest("#paint")) continue;
      if (!hit || !(e === hit || e.contains(hit))) out.push(`täckt: ${name(e)} av ${hit ? name(hit) : "utanför skärmen"}`);
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`utanför: ${name(e)}`);
    }
    if (!modal && !panel) {
      const groups = ["#choose", "#rotate", "#tools", "#routes", "#start", "#stats", "#paint", "#builds", "header .logo", "#wallet", "#audio", "#help", "#lobbychip",
        "#clock", "#count", "#velocity", "#drive [data-key=left]", "#drive [data-key=right]", "#drive [data-key=brake]", "#wheel", "#camera", "#nitro", "#message", "#brief", "#progress", "#pause", "#retry", "#recover", "#place"]
        .map((q) => [q, document.querySelector(q)])
        .filter(([, e]) => e && visible(e));
      for (let i = 0; i < groups.length; i++)
        for (let j = i + 1; j < groups.length; j++) {
          const [a, x] = groups[i],
            [b, y] = groups[j];
          if (x.contains(y) || y.contains(x)) continue;
          // The open part chooser is a popup over the information column.
          if ((a === "#choose" && ["#stats", "#paint", "#builds", "#rotate"].includes(b))) continue;
          if (document.body.classList.contains("palette") && (a === "#paint" || b === "#paint")) continue;
          const p = x.getBoundingClientRect(),
            q = y.getBoundingClientRect();
          const w = Math.min(p.right, q.right) - Math.max(p.left, q.left),
            h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          if (w > 2 && h > 2) out.push(`överlapp: ${a} / ${b} ${Math.round(w)}x${Math.round(h)}`);
        }
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push("sidan rullar i sidled");
    return out;
  });
}

/**
 * Drives through the real keyboard handlers. Steering is pulse-width modulated from the
 * read-only telemetry, the same rule as the headless physics driver.
 */
export function autopilot(page, track, { boost = false, lane = null } = {}) {
  return page.evaluate(
    ({ track, boost, lane }) => {
      clearInterval(window.__auto);
      const down = new Set();
      const key = (code, on) => {
        if (on === down.has(code)) return;
        on ? down.add(code) : down.delete(code);
        dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, bubbles: true }));
      };
      const [a, b, c, d] = track.curve;
      const slope = (s) => a * b * Math.cos(b * s) + c * d * Math.cos(d * s);
      let duty = 0;
      window.__auto = setInterval(() => {
        const t = window.gg.telemetry();
        if (t.run !== "running") {
          for (const code of [...down]) key(code, false);
          return;
        }
        const ahead = track.crates.filter(([s], i) => !t.crates.includes(i) && s > t.s - 3 && s < t.s + 75);
        let target = 0;
        if (ahead.length) {
          const free = [-6.5, -2.5, 2.5, 6.5, 0].filter((x) => ahead.every(([s, cx]) => s - ahead[0][0] > 20 || Math.abs(x - cx) > 3.4));
          target = free.sort((p, q) => Math.abs(p - t.lateral) - Math.abs(q - t.lateral))[0] ?? 0;
        }
        if (lane !== null) target = lane;
        const look = 10 + t.speed * 0.4;
        const off = t.lateral - target;
        const error = Math.atan(slope(t.s + look * 0.3)) - Math.atan(off / look) - t.heading;
        let steer = Math.abs(off) < 1.2 && Math.abs(error) < 0.05 ? 0 : Math.max(-1, Math.min(1, error * 6));
        if (!t.grounded) steer = Math.max(-1, Math.min(1, (target - t.lateral) / 2));
        duty += Math.abs(steer);
        const press = duty >= 1;
        if (press) duty -= 1;
        key("ArrowRight", press && steer > 0);
        key("ArrowLeft", press && steer < 0);
        key("Space", boost);
      }, 16);
    },
    { track, boost, lane },
  );
}
/** Flies through the real keyboard: towards the next ring, or along the line between rings. */
export function airpilot(page, track) {
  const rings = ringsOf(TYPED.find((t) => t.id === track.id));
  return page.evaluate((rings) => {
    clearInterval(window.__auto);
    const down = new Set();
    const key = (code, on) => {
      if (on === down.has(code)) return;
      on ? down.add(code) : down.delete(code);
      dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, bubbles: true }));
    };
    window.__auto = setInterval(() => {
      const t = window.gg.telemetry();
      if (t.run !== "running") {
        for (const code of [...down]) key(code, false);
        return;
      }
      const next = rings[t.nextGate] ?? rings.at(-1);
      const prev = rings[t.nextGate - 1] ?? { s: 0, x: 0, y: 4 };
      const u = next.s - t.s < 45 ? 1 : Math.max(0, Math.min(1, (t.s + 20 - prev.s) / (next.s - prev.s)));
      const x = prev.x + (next.x - prev.x) * u;
      const y = prev.y + (next.y - prev.y) * u;
      key("KeyD", x - t.lateral > 0.5);
      key("KeyA", t.lateral - x > 0.5);
      key("KeyW", y - t.height > 0.4);
      key("KeyS", t.height - y > 0.4);
    }, 16);
  }, rings);
}
export const stopAutopilot = (page) => page.evaluate(() => clearInterval(window.__auto));
