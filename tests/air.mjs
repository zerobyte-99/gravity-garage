/** Helicopter through the real UI: a solo flight from an empty save, then a two player race with a reload. */
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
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
  const host = await open(browser, app.url, 1366, 768, { errors });
  await host.click('#vehicle [data-vehicle="heli"]');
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
  assert.match(await guest.locator("#panel").innerText(), /Helikopterrace/);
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

// Every track loads and runs in both vehicles.
{
  const ids = TRACKS.map((t) => t.id);
  const best = Object.fromEntries(ids.map((id) => [id, [{ runId: id, trackId: id, build: {}, timeMs: 1000, penaltyMs: 0, gems: 0, clean: 0, endedAt: 1 }]]));
  const profile = { version: 1, active: 0, slots: [null, null, null], total: 200, finished: ids, secrets: ids, missions: ids.concat("clean", "power", "secret"), best, last: {}, lastAwarded: null, sound: true, reducedMotion: false };
  const page = await open(browser, app.url, 1366, 768, { errors, profile });
  for (const vehicle of ["car", "heli"]) {
    await page.click(`#vehicle [data-vehicle="${vehicle}"]`);
    for (const id of ids) {
      await page.click("#route");
      await page.click(`.course[data-track=${id}]`);
      await page.click("#panelclose");
      await page.click("#start");
      await page.waitForFunction(() => window.gg.telemetry().s > 25, null, { timeout: 30000 });
      assert.equal(await page.locator("#race.air").count(), vehicle === "heli" ? 1 : 0);
      await page.screenshot({ path: `evidence/heli/bana-${vehicle}-${id}.png` });
      await page.click("#pause");
      await page.click("#back");
      assert.deepEqual(errors, [], `${vehicle} ${id}`);
    }
    note(`Alla ${ids.length} banor startar och rullar: ${vehicle}`);
  }
  await page.context().close();
}

assert.deepEqual(errors, []);
note("inga konsolfel");
await writeFile("evidence/heli/logg.txt", log.join("\n") + "\n");
await browser.close();
app.close?.();
process.exit(0);
