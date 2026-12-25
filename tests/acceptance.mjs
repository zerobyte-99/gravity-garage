/**
 * Remaining acceptance points: B3, N2, V2 two fingers and focus, rotation while driving,
 * P1 over 60 s, P2 counts, and (only with D5_CONTAINER=<compose file>) a container restart.
 */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { TRACKS, autopilot, launch, layoutProblems, open, ready, server, stopAutopilot, telemetry } from "./browser.mjs";

const app = await server();
const browser = await launch();
const results = {};
const errors = [];
let failed = 0;
await mkdir("evidence/kvalitet", { recursive: true });
async function check(name, run) {
  if (process.env.ONLY && !name.startsWith(process.env.ONLY)) return;
  try {
    results[name] = { ok: true, detail: (await run()) ?? "" };
  } catch (error) {
    failed++;
    results[name] = { ok: false, detail: String(error.message).split("\n")[0] };
    if (process.env.DEBUG_CHECK) console.log(error.stack);
  }
  console.log(results[name].ok ? "OK " : "FEL", name, JSON.stringify(results[name].detail));
}
const profile = (extra = {}) => ({ version: 1, active: 0, slots: [null, null, null], total: 40, finished: ["moln", "is"], secrets: [], missions: [], best: {}, last: {}, lastAwarded: null, sound: false, reducedMotion: false, ...extra });
const toRunning = async (page) => {
  await page.click("#start");
  await page.waitForFunction(() => window.gg.telemetry().run === "running");
};
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("gg.profile.v1")));

await check("B1 ny profil och B2 ytterligheter", async () => {
  let page = await open(browser, app.url, 1366, 768, { errors });
  await page.screenshot({ path: "evidence/kvalitet/b1-ny-profil.png" });
  const text = await page.locator("body").innerText();
  for (const expected of ["Volt 07", "Molnpasset"]) assert.ok(text.toLowerCase().includes(expected.toLowerCase()), expected);
  // SPEC shows the mass in mounting mode.
  await page.click("#builds");
  await page.click("text=Montera och dekorera");
  assert.match(await page.locator("#panel .facts").innerText(), /743 kg/);
  await page.click("#panelclose");
  await toRunning(page);
  await page.context().close();
  const build = { name: "Prov", chassis: "sprint", wheels: "monster", engine: "v6", booster: "twin", wing: "maxi", paint: 0, mount: "low", extra: null, decal: "07", rim: "std" };
  for (const [name, patch] of [["monster-maxi", {}], ["pil-utan-vinge", { chassis: "pil", wheels: "terrain", wing: "none" }]]) {
    page = await open(browser, app.url, 1366, 768, { errors, profile: profile({ slots: [{ ...build, ...patch }, null, null] }) });
    await page.screenshot({ path: `evidence/kvalitet/b2-${name}.png` });
    await page.context().close();
  }
  return "743 kg, Volt 07, Molnpasset, start med ett tryck; bilder b2-*.png";
});

await check("K6 avbrutet lopp och K8 tre Mix-varianter ger ingen belöning", async () => {
  const page = await open(browser, app.url, 1366, 768, { errors, profile: profile() });
  const progress = async () => {
    const p = await saved(page);
    return p && JSON.stringify([p.total, p.best, p.last, p.lastAwarded]);
  };
  // One harmless change so that the profile is in storage.
  await page.click("#paint button:nth-child(2)");
  const before = await progress();
  await toRunning(page);
  await page.waitForTimeout(2000);
  await page.click("#pause");
  await page.click("text=Till garaget");
  assert.equal(await progress(), before, "avbrutet lopp");
  const seeds = [];
  for (let i = 0; i < 3; i++) {
    await page.click("#route");
    await page.click(`#panel >> text=${i ? "Ny mix" : "Mix"} >> nth=-1`);
    await page.click("#panelclose");
    seeds.push((await page.locator("#routename").innerText()).match(/\d+/)?.[0]);
    await toRunning(page);
    await autopilot(page, TRACKS[0]);
    await page.waitForFunction(() => document.body.innerText.includes("Mix räknas inte"), null, { timeout: 90000 });
    await stopAutopilot(page);
    await page.click("text=Bygg om");
  }
  assert.equal(await progress(), before, "Mix");
  assert.equal(new Set(seeds).size, 3, seeds.join());
  await page.context().close();
  return `avbrott utan belöning; Mix ${seeds.join(", ")} i mål utan ändrad profil`;
});

await check("B3 alla lacker och tre sparplatser", async () => {
  const page = await open(browser, app.url, 1366, 768, { errors, profile: profile() });
  const paints = await page.locator("#paint button").count();
  // Backwards, so the first click already changes the default paint and writes the profile.
  for (let i = paints - 1; i >= 0; i--) {
    await page.click(`#paint button:nth-child(${i + 1})`);
    assert.equal((await saved(page)).slots[0].paint, i);
  }
  for (const [slot, paint] of [[1, 2], [2, 3]]) {
    await page.click(`#paint button:nth-child(${paint})`);
    await page.click("#builds");
    await page.click("#panel >> text=Spara hit >> nth=0");
    await page.click("#panelclose");
  }
  await page.click("#paint button:nth-child(4)");
  const slots = (await saved(page)).slots;
  assert.ok(slots.every(Boolean), JSON.stringify(slots));
  await page.click("#builds");
  await page.screenshot({ path: "evidence/kvalitet/b3-tre-byggen.png" });
  await page.reload();
  await ready(page);
  assert.deepEqual((await saved(page)).slots, slots);
  await page.context().close();
  return `${paints} lacker valda och sparade; tre sparplatser kvar efter omladdning`;
});

await check("B3 lack, fäste, fel släpp, ångra, tre byggplatser", async () => {
  const page = await open(browser, app.url, 1366, 768, { errors, profile: profile() });
  await page.click("#paint button:nth-child(4)");
  await page.click("#builds");
  await page.click("text=Montera och dekorera");
  await page.click(".item[data-item=booster]");
  await page.click("#panel >> button[aria-label='Montera hög']");
  assert.equal((await saved(page)).slots[0].mount, "high");
  const mass = () => page.locator("#panel .facts").innerText();
  await page.click(".item[data-item=trim]");
  await page.click("#panel >> button[aria-label='Montera fram']");
  const withWeight = await mass();
  // Drag a part onto a ring it does not fit: the build must stay as it was.
  await page.waitForTimeout(400);
  const before = JSON.stringify((await saved(page)).slots[0]);
  await page.locator(".item[data-item=cell]").scrollIntoViewIfNeeded();
  const from = await page.locator(".item[data-item=cell]").boundingBox();
  const to = await page.locator(".ring[data-target=low]").boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  assert.equal(JSON.stringify((await saved(page)).slots[0]), before);
  const message = await page.locator("#panel .status").innerText();
  await page.click("#panel >> text=Ångra");
  assert.equal((await saved(page)).slots[0].extra, null);
  await page.click("#panelclose");
  await page.click("#builds");
  await page.click("#panel >> text=Spara hit >> nth=0");
  await page.click("#paint button:nth-child(2)").catch(() => {});
  await page.click("#panelclose");
  await page.click("#paint button:nth-child(2)");
  const slots = (await saved(page)).slots;
  assert.ok(slots[0] && slots[1]);
  assert.notEqual(slots[0].paint, slots[1].paint);
  await page.reload();
  await ready(page);
  assert.deepEqual((await saved(page)).slots, slots);
  await page.context().close();
  return `${withWeight}; fel släpp: ${message}; två olika byggen kvar efter omladdning`;
});

await check("V2 två fingrar, tangentbord och fokus", async () => {
  const page = await open(browser, app.url, 844, 390, { errors });
  await toRunning(page);
  const session = await page.context().newCDPSession(page);
  const points = await page.evaluate(() =>
    ["right", "boost"].map((key, id) => {
      const r = document.querySelector(`[data-key=${key}]`).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
    }),
  );
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points });
  assert.equal(await page.locator(".ctrl.on").count(), 2);
  // One finger slides off its button before lifting.
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...points[0], y: 40 }, points[1]] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.equal(await page.locator(".ctrl.on").count(), 0);
  await page.keyboard.press("Escape");
  await page.waitForSelector("#modal:not([hidden])");
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(() => !!document.activeElement.closest("#modal")), "fokus lämnar dialogen");
  }
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.gg.telemetry().run === "running");
  await page.context().close();
  return "två samtidiga beröringar, släpp utanför knappen, fokus stannar i dialogen";
});

await check("Vridning under körning och öppna paneler", async () => {
  const page = await open(browser, app.url, 768, 1024, { errors, profile: profile() });
  await page.click("#builds");
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(400);
  assert.deepEqual(await layoutProblems(page), []);
  await page.click("#panelclose");
  const build = (await telemetry(page)).build;
  await toRunning(page);
  await page.keyboard.down("ArrowRight");
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(400);
  await page.keyboard.up("ArrowRight");
  assert.equal(await page.locator(".ctrl.on").count(), 0);
  assert.deepEqual((await telemetry(page)).build, build);
  assert.deepEqual(await layoutProblems(page), []);
  await page.context().close();
});

await check("N2 startskillnad för fyra klienter", async () => {
  const pages = [];
  const host = await open(browser, app.url, 1024, 768, { errors });
  pages.push(host);
  await host.click("#family");
  await host.click("text=Skapa rum");
  const code = (await host.locator(".roomcode strong").innerText()).replace(/\D/g, "");
  for (let i = 0; i < 3; i++) {
    const page = await open(browser, app.url, 390, 844, { errors });
    await page.click("#family");
    await page.fill("input[aria-label=Rumskod]", code);
    await page.click("#panel >> text=Gå med");
    await page.click("#panel >> button:has-text('Redo')");
    pages.push(page);
  }
  await host.waitForFunction(() => document.querySelectorAll(".drivers .ready").length === 3);
  const started = pages.map((p) =>
    p.waitForFunction(() => window.gg.telemetry().run === "running" && Date.now(), null, { polling: "raf", timeout: 30000 }).then((h) => h.jsonValue()),
  );
  await host.click("#panel >> text=Starta");
  const times = await Promise.all(started);
  const spread = Math.max(...times) - Math.min(...times);
  await host.waitForTimeout(2500);
  const ghosts = await host.locator("#labels span").count();
  await host.screenshot({ path: "evidence/kvalitet/fyra-bilar.png" });
  for (const p of pages) await p.context().close();
  assert.ok(spread <= 150, spread + " ms");
  assert.equal(ghosts, 3);
  return `största startskillnad ${spread} ms, tre andra bilar visas`;
});

await check("P1 bildtid under 60 s körning", async () => {
  const out = [];
  for (const [w, h] of [[1920, 1080], [390, 844]]) {
    const page = await open(browser, app.url, w, h, { errors });
    await toRunning(page);
    const track = TRACKS[0];
    await autopilot(page, track, { boost: true });
    const frames = [];
    let seen = 0;
    const end = Date.now() + 62000;
    while (Date.now() < end) {
      if (await page.locator("#modal:not([hidden]) .time").count()) {
        await page.click("#ok");
        await autopilot(page, track, { boost: true });
      }
      await page.waitForTimeout(2000);
      seen++;
    }
    const t = await telemetry(page);
    frames.push(...t.frameMs);
    frames.sort((a, b) => a - b);
    const at = (q) => +frames[Math.floor(q * (frames.length - 1))].toFixed(1);
    out.push(`${w}x${h}: ${frames.length} bilder, median ${at(0.5)} ms, p95 ${at(0.95)} ms, p99 ${at(0.99)} ms, upplösningsfaktor ${t.quality.toFixed(2)}, ${t.renderer}`);
    await page.context().close();
  }
  return out.join(" | ");
});

await check("P2 20 omstarter och 10 världsbyten utan växande resurser", async () => {
  const page = await open(browser, app.url, 1366, 768, { errors, profile: profile({ sound: true }) });
  await page.evaluate(() => {
    const live = new Set();
    const [set, clear, iset, iclear, raf] = [setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame].map((f) => f.bind(window));
    window.setTimeout = (fn, ms, ...a) => {
      const id = set(() => (live.delete(id), fn(...a)), ms);
      live.add(id);
      return id;
    };
    window.clearTimeout = (id) => (live.delete(id), clear(id));
    window.setInterval = (fn, ms) => {
      const id = iset(fn, ms);
      live.add(id);
      return id;
    };
    window.clearInterval = (id) => (live.delete(id), iclear(id));
    let sockets = 0;
    const Real = WebSocket;
    window.WebSocket = class extends Real {
      constructor(url) {
        super(url);
        sockets++;
        this.addEventListener("close", () => sockets--);
      }
    };
    window.__res = () => ({ timers: live.size, sockets });
    let frames = 0;
    window.requestAnimationFrame = (fn) => raf((t) => (frames++, fn(t)));
    window.__frames = () => frames;
  });
  const sample = async () => ({ ...(await telemetry(page)).memory, audio: (await telemetry(page)).audioNodes, ...(await page.evaluate(() => window.__res())) });
  const seen = [];
  let restarts = 0;
  for (let n = 0; n < 10; n++) {
    const id = ["moln", "is", "natt"][n % 3];
    await page.click("#route");
    await page.click(`.course[data-track=${id}]`);
    await page.click("#panelclose");
    await toRunning(page);
    for (let i = 0; i < 2; i++, restarts++) {
      await page.click("#retry");
      await page.waitForFunction(() => window.gg.telemetry().run === "running");
    }
    await page.waitForTimeout(2000);
    seen.push({ id, ...(await sample()) });
    await page.click("#pause");
    await page.click("text=Till garaget");
  }
  // A room opened and left again must close its socket.
  for (let i = 0; i < 3; i++) {
    await page.click("#family");
    await page.click("text=Skapa rum");
    await page.waitForSelector(".roomcode");
    await page.click("#panel >> text=Lämna");
  }
  await page.waitForTimeout(2500);
  const rate = await page.evaluate(async () => {
    const a = window.__frames();
    await new Promise((done) => window.setTimeout(done, 1000));
    return window.__frames() - a;
  });
  const end = await sample();
  for (const id of ["moln", "is", "natt"]) {
    const same = seen.filter((s) => s.id === id);
    const first = same[0];
    for (const s of same.slice(1)) assert.ok(s.geometries <= first.geometries + 3 && s.textures <= first.textures + 1 && s.timers <= first.timers + 3 && s.audio <= first.audio + 3, id + " " + JSON.stringify(same));
  }
  assert.equal(end.sockets, 0);
  assert.ok(rate <= 70, "mer än en körloop: " + rate + " anrop per sekund");
  await page.context().close();
  return `${restarts} omstarter, ${seen.length} världsbyten; först ${JSON.stringify(seen[0])}; sist ${JSON.stringify(seen.at(-1))}; efter lobbyer ${JSON.stringify(end)}; ${rate} bildanrop/s`;
});

await check("V1 bilder: ramp, krasch, väder och rymdval", async () => {
  const page = await open(browser, app.url, 1366, 768, { errors, profile: profile() });
  const shot = (name) => page.screenshot({ path: `evidence/kvalitet/v1-${name}.png` });
  // Aim at the first crate to see debris.
  await toRunning(page);
  const [at, x] = TRACKS[0].crates[0];
  await autopilot(page, TRACKS[0], { lane: x });
  await page.waitForFunction((s) => window.gg.telemetry().crates.length > 0 || window.gg.telemetry().s > s + 5, at, { polling: "raf", timeout: 30000 });
  const hit = (await telemetry(page)).crates.length;
  await page.waitForTimeout(90);
  await shot("krasch");
  await stopAutopilot(page);
  await page.click("#pause");
  await page.click("text=Till garaget");
  for (const t of TRACKS.slice(1)) {
    await page.click("#route");
    await page.click(`.course[data-track=${t.id}]`);
    await page.click("#panelclose");
    await toRunning(page);
    await autopilot(page, t);
    const last = t.gaps.at(-1)[0];
    for (const [name, s] of [["ramp", t.gaps[0][0] - 8], ["sista-1", last - 110], ["sista-2", last - 45]]) {
      await page.waitForFunction((v) => window.gg.telemetry().s > v, s, { polling: "raf", timeout: 60000 });
      await shot(`${t.id}-${name}`);
    }
    await stopAutopilot(page);
    await page.click("#pause");
    await page.click("text=Till garaget");
  }
  await page.context().close();
  return `${hit} låda träffad; bilder i evidence/kvalitet/v1-*.png`;
});

if (process.env.D5_CONTAINER)
  await check("D5 omstart av containern mitt i ett rum", async () => {
    const page = await open(browser, app.url, 1366, 768, { profile: profile({ total: 17 }) });
    await page.click("#family");
    await page.click("text=Skapa rum");
    await page.waitForSelector(".roomcode");
    execFileSync("docker", ["compose", "-f", process.env.D5_CONTAINER, "restart", "garage"], { stdio: "inherit" });
    await page.waitForFunction(() => /servern|kontakt|Platsen/i.test(document.querySelector("#panel .status.bad")?.textContent ?? ""), null, { timeout: 30000 });
    const message = await page.locator("#panel .status.bad").innerText();
    await page.screenshot({ path: "evidence/kvalitet/efter-omstart.png" });
    for (let i = 0; i < 40 && !(await fetch(app.url + "/healthz").then((r) => r.ok, () => false)); i++) await page.waitForTimeout(500);
    await page.click("text=Skapa rum");
    await page.waitForSelector(".roomcode");
    await page.reload();
    await ready(page);
    assert.equal(await page.locator("#total").innerText(), "17");
    for (const path of ["/preview.html", "/package.json", "/server/index.mjs", "/src/main.ts", "/SPEC.md", "/content/parts.json", "/..%2fpackage.json"]) {
      const response = await fetch(app.url + path);
      const body = await response.text();
      assert.ok(response.status === 404 || body.includes('id="garage"'), path + " serveras");
      assert.ok(!body.includes('"dependencies"') && !body.includes("Gravity-Garage-preview"), path);
    }
    await page.context().close();
    return `besked: ${message}; nytt rum skapat; sparfil kvar; projektfiler serveras inte`;
  });

await browser.close();
app.close();
await writeFile(`evidence/kvalitet/acceptans${process.env.ONLY ? "-" + process.env.ONLY : ""}.json`, JSON.stringify({ results, errors }, null, 2) + "\n");
console.log(errors.filter((e) => !/WebSocket|ERR_/.test(e)));
process.exit(failed ? 1 : 0);
