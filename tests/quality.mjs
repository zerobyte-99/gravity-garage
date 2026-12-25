/** Offline use, robustness, interruption, sound, frame time, leaks and a second engine. */
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { TRACKS, autopilot, launch, layoutProblems, open, ready, server, stopAutopilot, telemetry } from "./browser.mjs";

const app = await server();
const browser = await launch();
const results = {};
const errors = [];
await mkdir("evidence/kvalitet", { recursive: true });
let failed = 0;
async function check(name, run) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  // SKIP=WebKit on hosts without its system libraries; run that one with ONLY=WebKit elsewhere.
  if (process.env.SKIP && name.includes(process.env.SKIP)) return;
  try {
    results[name] = { ok: true, detail: (await run()) ?? "" };
  } catch (error) {
    failed++;
    results[name] = { ok: false, detail: String(error.message).split("\n")[0] };
  }
  console.log(results[name].ok ? "OK " : "FEL", name, JSON.stringify(results[name].detail));
}
const fresh = async (options = {}) => {
  const context = await browser.newContext({ viewport: options.viewport || { width: 1366, height: 768 }, reducedMotion: options.reducedMotion });
  if (options.init) await context.addInitScript(options.init);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  return page;
};
const toRunning = async (page) => {
  await page.click("#start");
  await page.waitForFunction(() => window.gg.telemetry().run === "running");
};

await check("D4 inga externa anrop, andra ursprung blockerade", async () => {
  const page = await fresh();
  const host = new URL(app.url).host;
  const outside = [];
  let total = 0;
  await page.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    total++;
    if (url.host !== host && url.protocol.startsWith("http")) return (outside.push(url.href), route.abort());
    return route.continue();
  });
  await page.goto(app.url);
  await ready(page);
  for (const id of ["moln"]) {
    await toRunning(page);
    await autopilot(page, TRACKS.find((t) => t.id === id));
    await page.waitForSelector("#modal:not([hidden]) .time", { timeout: 90000 });
    await stopAutopilot(page);
  }
  assert.deepEqual(outside, []);
  await page.context().close();
  return `${total} anrop, 0 externa, hela Molnpasset spelat`;
});

await check("K9 nekad lagring ger minnesläge", async () => {
  const page = await fresh({ init: () => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("nekad", "SecurityError"); } }) });
  await page.goto(app.url);
  await ready(page);
  await page.click("#paint button:nth-child(2)");
  assert.match(await page.locator("#toast").innerText(), /sparar inte/);
  await toRunning(page);
  await page.context().close();
  return "spelet fungerar, besked visas";
});

await check("K9 trasig profil ger säker standardbil", async () => {
  const page = await fresh({ init: () => localStorage.setItem("gg.profile.v1", '{"version":1,"slots":[{"chassis":"x","paint":99}],"total":-5,') });
  await page.goto(app.url);
  await ready(page);
  const t = await telemetry(page);
  assert.equal(t.build.chassis, "sprint");
  assert.equal(await page.locator("#total").innerText(), "0");
  await page.context().close();
  return "standardbil, 0 kristaller";
});

await check("utan WebGL 2 visas svenskt felmeddelande", async () => {
  const page = await fresh({
    init: () => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return /webgl/.test(type) ? null : original.call(this, type, ...rest);
      };
    },
  });
  await page.goto(app.url);
  await page.waitForSelector("#fatal:not([hidden])");
  await page.screenshot({ path: "evidence/kvalitet/utan-webgl.png" });
  const text = await page.locator("#fataltitle").innerText();
  await page.context().close();
  return text;
});

await check("tappad grafikkontext ger besked och omladdning", async () => {
  const page = await fresh();
  await page.goto(app.url);
  await ready(page);
  await page.evaluate(() => document.querySelector("#view").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
  await page.waitForSelector("#fatal:not([hidden])");
  const text = await page.locator("#fatal").innerText();
  await page.click("#fatalretry");
  await ready(page);
  await page.context().close();
  return text.replace(/\s+/g, " ");
});

await check("K5/V2 fliken döljs: paus, stilla tid, inga fastnade knappar", async () => {
  const page = await fresh();
  await page.goto(app.url);
  await ready(page);
  await toRunning(page);
  await page.keyboard.down("Space");
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(500);
  const hide = (hidden) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  const before = await telemetry(page);
  await page.waitForTimeout(5000);
  await hide(false);
  const after = await telemetry(page);
  assert.equal(after.run, "paused");
  assert.equal(after.timeMs, before.timeMs);
  assert.equal(after.steps, before.steps);
  assert.equal(await page.locator(".ctrl.on").count(), 0);
  await page.click("#ok");
  await page.waitForFunction(() => window.gg.telemetry().run === "running");
  await page.waitForTimeout(400);
  assert.ok((await telemetry(page)).timeMs - after.timeMs < 1200, "inget tidshopp");
  await page.context().close();
  return "5 s dold flik (simulerad visibilitychange)";
});

await check("V2 avbruten pekare släpper styrningen", async () => {
  const page = await fresh();
  await page.goto(app.url);
  await ready(page);
  await toRunning(page);
  const box = await page.locator("[data-key=left]").boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  assert.equal(await page.locator(".ctrl.on").count(), 1);
  await page.evaluate(() => document.querySelector("[data-key=left]").dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1, bubbles: true })));
  assert.equal(await page.locator(".ctrl.on").count(), 0);
  await page.mouse.up();
  await page.context().close();
});

await check("V3 tyst start förblir tyst, ljud av/på", async () => {
  const page = await fresh();
  await page.goto(app.url);
  await ready(page);
  await toRunning(page);
  await page.waitForTimeout(600);
  assert.equal((await telemetry(page)).audioNodes, 0);
  await page.click("#pause");
  await page.click("text=Till garaget");
  await page.click("#audio");
  await toRunning(page);
  await page.waitForTimeout(600);
  const on = (await telemetry(page)).audioNodes;
  assert.ok(on > 0, "ljudnoder när ljudet är på");
  await page.click("#pause");
  await page.click("text=Till garaget");
  await page.click("#audio");
  await page.waitForTimeout(800);
  const off = (await telemetry(page)).audioNodes;
  await page.reload();
  await ready(page);
  assert.equal(await page.locator("#audio").getAttribute("aria-pressed"), "false");
  await page.context().close();
  return `noder: tyst 0, på ${on}, av igen ${off}`;
});

await check("V2 reducerad rörelse", async () => {
  const page = await fresh({ reducedMotion: "reduce" });
  await page.goto(app.url);
  await ready(page);
  assert.ok(await page.evaluate(() => document.body.classList.contains("calm")));
  await toRunning(page);
  await page.context().close();
});

await check("P2 inga växande resurser efter tio omstarter och banbyten", async () => {
  const page = await open(browser, app.url, 1366, 768, {
    errors,
    profile: { version: 1, active: 0, slots: [null, null, null], total: 0, finished: ["moln", "is"], secrets: [], missions: [], best: {}, last: {}, lastAwarded: null, sound: true, reducedMotion: false },
  });
  const round = async (id) => {
    await page.click("#route");
    await page.click(`.course[data-track=${id}]`);
    await page.click("#panelclose");
    await toRunning(page);
    for (let i = 0; i < 3; i++) {
      await page.click("#retry");
      await page.waitForFunction(() => window.gg.telemetry().run === "running");
    }
    const inRace = await telemetry(page);
    await page.click("#pause");
    await page.click("text=Till garaget");
    await page.waitForTimeout(500);
    return { race: inRace.memory, garage: (await telemetry(page)).memory, audio: inRace.audioNodes };
  };
  const seen = [];
  for (const id of ["moln", "is", "natt", "moln", "is", "natt"]) seen.push({ id, ...(await round(id)) });
  for (let i = 0; i < 3; i++) {
    const a = seen[i],
      b = seen[i + 3];
    assert.ok(b.race.geometries <= a.race.geometries + 3 && b.race.textures <= a.race.textures + 1, "bana " + a.id + " " + JSON.stringify([a, b]));
    assert.ok(b.garage.geometries <= a.garage.geometries + 3 && b.garage.textures <= a.garage.textures + 1);
    assert.ok(b.audio <= a.audio + 3);
  }
  await page.context().close();
  return seen.map((s) => `${s.id}: lopp ${s.race.geometries}g/${s.race.textures}t, garage ${s.garage.geometries}g/${s.garage.textures}t, ljud ${s.audio}`).join(" | ");
});

await check("P1 bildtid", async () => {
  const out = [];
  for (const [w, h] of [[1366, 768], [1920, 1080], [390, 844]]) {
    for (const id of ["moln", "natt"]) {
      const page = await open(browser, app.url, w, h, {
        errors,
        profile: { version: 1, active: 0, slots: [null, null, null], total: 0, finished: ["moln", "is"], secrets: [], missions: [], best: {}, last: {}, lastAwarded: null, sound: false, reducedMotion: false },
      });
      await page.click("#route");
      await page.click(`.course[data-track=${id}]`);
      await page.click("#panelclose");
      await toRunning(page);
      await autopilot(page, TRACKS.find((t) => t.id === id), { boost: true });
      await page.waitForTimeout(12000);
      await stopAutopilot(page);
      const t = await telemetry(page);
      // Skip the first second, when shaders compile.
      const frames = t.frameMs.slice(60).sort((a, b) => a - b);
      const at = (q) => +frames[Math.floor(q * (frames.length - 1))].toFixed(1);
      out.push({ size: `${w}x${h}`, track: id, frames: frames.length, median: at(0.5), p95: at(0.95), quality: +t.quality.toFixed(2), renderer: t.renderer });
      await page.context().close();
    }
  }
  results.bildtid = out;
  assert.ok(out.every((o) => o.median <= 34), "median över 34 ms");
  return out.map((o) => `${o.size} ${o.track}: median ${o.median} ms, p95 ${o.p95} ms, upplösningsfaktor ${o.quality}`).join(" | ") + " | " + out[0].renderer;
});

await check("V3 WebKit: garage, lopp och layout", async () => {
  const other = await launch("webkit");
  try {
    const out = [];
    for (const [w, h] of [[390, 844], [1366, 768]]) {
      const page = await open(other, app.url, w, h, { errors });
      await page.screenshot({ path: `evidence/kvalitet/webkit-garage-${w}.png` });
      const problems = await layoutProblems(page);
      await toRunning(page);
      await page.waitForFunction(() => window.gg.telemetry().s > 30, null, { timeout: 60000 });
      await page.screenshot({ path: `evidence/kvalitet/webkit-lopp-${w}.png` });
      assert.deepEqual(problems, []);
      out.push(`${w}x${h} ok`);
      await page.context().close();
    }
    return "WebKit " + other.version() + ": " + out.join(", ");
  } finally {
    await other.close();
  }
});

await check("inga webbläsarfel", async () => assert.deepEqual(errors, []));
await browser.close();
app.close();
await writeFile(`evidence/kvalitet/resultat${process.env.ONLY ? "-" + process.env.ONLY : ""}.json`, JSON.stringify(results, null, 2) + "\n");
process.exit(failed ? 1 : 0);
