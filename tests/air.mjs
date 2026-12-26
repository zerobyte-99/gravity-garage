/** Helicopter and plane through the real UI: a solo flight from an empty save, then a two player race with a reload. */
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { ringsOf } from "../src/game/air.ts";
import { TRACKS as TYPED } from "../src/game/content.ts";
import { TRACKS, airpilot, launch, layoutProblems, open, ready, server, stopAutopilot, telemetry } from "./browser.mjs";

const app = await server("0.0.0.0");
const browser = await launch();
const errors = [];
const log = [];
const note = (text) => (log.push(text), console.log(text));
const shot = (page, name) => page.screenshot({ path: `evidence/heli/${name}.png` });
const track = TRACKS[0];
const profileOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("gg.profile.v1")));
await mkdir("evidence/heli", { recursive: true });

{
  const page = await open(browser, app.url, 1366, 768, { errors });
  await page.click('#vehicle [data-vehicle="heli"]');
  assert.equal(await page.locator(".part:visible").count(), 3);
  await shot(page, "garage");
  await page.click("#start");
  await airpilot(page, track);
  await page.waitForFunction(() => window.gg.telemetry().s > 90, null, { timeout: 40000 });
  await shot(page, "flygning");
  await page.waitForSelector("#modal:not([hidden]) .time", { timeout: 90000 });
  await stopAutopilot(page);
  const t = await telemetry(page);
  const text = await page.locator("#detail").innerText();
  await shot(page, "resultat");
  assert.match(text, new RegExp(`${track.gates.length} av ${track.gates.length} ringar`));
  assert.match(text, /Rotor: Tandem/);
  const saved = await profileOf(page);
  assert.equal(saved.best["heli:moln"].length, 1);
  assert.equal(saved.best.moln, undefined);
  assert.deepEqual(saved.finished, []);
  assert.equal(saved.total, t.gems);
  assert.deepEqual(await layoutProblems(page), [], "resultatdialogen");
  note(`Solo: ${text.split("\n")[0]}, ${t.gems} kristaller, ${t.resets} återställningar`);
  await page.reload();
  await ready(page);
  assert.equal((await profileOf(page)).slots[0].vehicle, "heli");
  assert.equal(await page.locator('#vehicle [data-vehicle="heli"]').getAttribute("aria-pressed"), "true");
  note("Fordonsvalet och flygrekordet finns kvar efter omladdning");
  await page.context().close();
}

{
  const ids = TRACKS.map((t) => t.id);
  const profile = { version: 1, active: 0, slots: [null, null, null], total: 200, finished: ids, secrets: [], missions: [], best: {}, last: {}, lastAwarded: null, sound: true, reducedMotion: false };
  const page = await open(browser, app.url, 1366, 768, { errors, profile });
  await page.click('#vehicle [data-vehicle="plane"]');
  assert.equal(await page.locator(".part:visible").count(), 3);
  await page.click("#wallet");
  const before = Number(await page.locator("#total").innerText());
  await page.click('#panel button:has-text("Köp")');
  assert.equal(Number(await page.locator("#total").innerText()), before - 20);
  await shot(page, "verkstad");
  await page.click("#panelclose");
  await page.click("#route");
  await page.click('.levels button:has-text("Svår")');
  await page.click("#panelclose");
  assert.match(await page.locator("#routename").innerText(), /Svår/);
  await page.click("#start");
  await airpilot(page, track);
  await page.waitForSelector("#modal:not([hidden]) .time", { timeout: 90000 });
  await stopAutopilot(page);
  const t = await telemetry(page);
  const text = await page.locator("#detail").innerText();
  await shot(page, "plan-resultat");
  assert.match(text, new RegExp(`${track.gates.length} av ${track.gates.length} ringar`));
  await page.reload();
  await ready(page);
  const saved = await profileOf(page);
  assert.equal(saved.best["plane:moln@hard"].length, 1);
  assert.deepEqual([saved.level, saved.upgrades.plane, saved.slots[0].vehicle], ["hard", [1, 0, 0], "plane"]);
  note(`Plan på Svår med en köpt uppgradering: ${text.split("\n")[0]}, ${t.resets} återställningar; nivå, köp och rekord finns kvar efter omladdning`);
  await page.context().close();
}

{
  const host = await open(browser, app.url, 1366, 768, { errors });
  await host.click('#vehicle [data-vehicle="plane"]');
  await host.click("#family");
  await host.fill("input[aria-label=Förarnamn]", "Anna");
  await host.click("#panel >> text=Skapa rum");
  await host.waitForSelector(".roomcode strong");
  const code = (await host.locator(".roomcode strong").innerText()).replace(/\D/g, "");
  // The guest has the car chosen and still has to fly.
  const guest = await open(browser, app.url, 390, 844, { errors, touch: true });
  await guest.click("#family");
  await guest.fill("input[aria-label=Förarnamn]", "Bo");
  await guest.fill("input[aria-label=Rumskod]", code);
  await guest.click("#panel >> text=Gå med");
  await guest.waitForSelector(".roomcode strong");
  assert.match(await guest.locator("#panel").innerText(), /Flygrace/);
  await guest.click("#panel >> button:has-text('Redo')");
  await host.waitForFunction(() => document.querySelectorAll(".drivers .ready").length === 1);
  await host.click("#panel >> text=Starta");
  for (const p of [host, guest]) await p.waitForFunction(() => window.gg.telemetry().run === "running", null, { timeout: 30000 });
  assert.ok(await guest.locator("#race.air").count(), "gästen flyger");
  await airpilot(host, track);
  await airpilot(guest, track);
  await guest.waitForFunction(() => window.gg.telemetry().nextGate >= 2, null, { timeout: 60000 });
  await shot(guest, "familjerace-gast");
  await guest.reload();
  await guest.waitForFunction(() => window.gg?.telemetry().run === "running", null, { timeout: 30000 });
  await airpilot(guest, track);
  assert.ok((await telemetry(guest)).nextGate >= 2, "gästen fortsätter från godkänd ring");
  for (const p of [host, guest]) await p.waitForSelector(".results", { timeout: 120000 });
  const table = await host.locator(".results").innerText();
  assert.doesNotMatch(table, /Ej i mål/, table);
  await shot(guest, "familjerace-resultat");
  note(`Familjerace med omladdning: ${table.replace(/\s+/g, " ")}`);
  await host.context().close();
  await guest.context().close();
}

// Phone: the three camera views, then a whole flight with one thumb on the wheel and no keys.
for (const [vehicle, body] of [["heli", "kolibri"], ["heli", "ufo"], ["plane", "sparven"]]) {
  const build = vehicle === "heli" ? { vehicle, heliBody: body } : { vehicle, planeBody: body };
  const profile = { version: 1, active: 0, slots: [build, null, null], total: 200, finished: TRACKS.map((t) => t.id), secrets: TRACKS.map((t) => t.id), missions: TRACKS.map((t) => t.mission), best: {}, last: {}, lastAwarded: null, sound: false, reducedMotion: false };
  const page = await open(browser, app.url, 844, 390, { errors, profile, touch: true });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints = []) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await page.tap("#start");
  await page.waitForFunction(() => window.gg.telemetry().run === "running", null, { timeout: 30000 });
  const box = await page.locator("#wheel").boundingBox();
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const reach = box.width * 0.4;
  const rings = ringsOf(TYPED.find((t) => t.id === "moln"));
  const views = [];
  await touch("touchStart", [{ ...centre, id: 1 }]);
  let shots = 0;
  const started = Date.now();
  while (Date.now() - started < 90000) {
    const t = await telemetry(page);
    if (t.run !== "running") break;
    const next = rings[t.nextGate] ?? rings.at(-1);
    const prev = rings[t.nextGate - 1] ?? { s: 0, x: 0, y: 4 };
    const u = next.s - t.s < 45 ? 1 : Math.max(0, Math.min(1, (t.s + 20 - prev.s) / (next.s - prev.s)));
    const dx = prev.x + (next.x - prev.x) * u - t.lateral;
    const dy = prev.y + (next.y - prev.y) * u - t.height;
    const push = (d) => (Math.abs(d) < 0.3 ? 0 : Math.max(-1, Math.min(1, d / 2.5)) * reach);
    const thumb = { x: centre.x + push(dx), y: centre.y - push(dy), id: 1 };
    await touch("touchMove", [thumb]);
    // A look through each camera on the way, taken with a second finger.
    if (shots < 3 && t.s > 70 + shots * 130) {
      views.push(t.view);
      await page.screenshot({ path: `evidence/heli/kamera-${body}-${t.view}.png` });
      const c = await page.locator("#camera").boundingBox();
      const button = { x: c.x + c.width / 2, y: c.y + c.height / 2, id: 2 };
      await touch("touchStart", [thumb, button]);
      await touch("touchEnd", [button]);
      shots++;
    }
    await page.waitForTimeout(30);
  }
  await touch("touchEnd");
  await page.waitForSelector("#modal:not([hidden]) .time", { timeout: 30000 });
  const text = await page.locator("#detail").innerText();
  const t = await telemetry(page);
  assert.deepEqual([...views].sort(), ["chase", "driver", "high"]);
  assert.match(text, /av \d+ ringar/);
  note(`Pekskärm ${body}: ${text.split("\n")[0]} med enbart ratten, ${t.resets} återställningar, vyer ${views.join(", ")}`);
  await page.context().close();
}

// Every track loads and runs in both vehicles.
{
  const ids = TRACKS.map((t) => t.id);
  const best = Object.fromEntries(ids.map((id) => [id, [{ runId: id, trackId: id, build: {}, timeMs: 1000, penaltyMs: 0, gems: 0, clean: 0, endedAt: 1 }]]));
  const profile = { version: 1, active: 0, slots: [null, null, null], total: 200, finished: ids, secrets: ids, missions: ids.concat("clean", "power", "secret"), best, last: {}, lastAwarded: null, sound: true, reducedMotion: false };
  const page = await open(browser, app.url, 1366, 768, { errors, profile });
  for (const [vehicle, level] of [["car", "normal"], ["heli", "normal"], ["plane", "normal"], ["car", "easy"], ["plane", "easy"], ["car", "hard"], ["heli", "hard"]]) {
    await page.click(`#vehicle [data-vehicle="${vehicle}"]`);
    await page.click("#route");
    await page.click(`.levels button:has-text("${{ easy: "Lätt", normal: "Normal", hard: "Svår" }[level]}")`);
    await page.click("#panelclose");
    for (const id of level === "normal" ? ids : ids.slice(-6)) {
      await page.click("#route");
      await page.click(`.course[data-track=${id}]`);
      await page.click("#panelclose");
      await page.click("#start");
      await page.waitForFunction(() => window.gg.telemetry().s > 25, null, { timeout: 30000 });
      assert.equal(await page.locator("#race.air").count(), vehicle === "car" ? 0 : 1);
      await page.screenshot({ path: `evidence/heli/bana-${vehicle}-${level}-${id}.png` });
      await page.click("#pause");
      await page.click("#back");
      assert.deepEqual(errors, [], `${vehicle} ${level} ${id}`);
    }
    note(`${level === "normal" ? `Alla ${ids.length}` : "De 6 nya"} banorna startar och rullar: ${vehicle}, ${level}`);
  }
  await page.context().close();
}

assert.deepEqual(errors, []);
note("inga konsolfel");
await writeFile("evidence/heli/logg.txt", log.join("\n") + "\n");
await browser.close();
app.close?.();
process.exit(0);
