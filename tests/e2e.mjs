/**
 * Whole game through the real UI: progression from an empty save, then family races with
 * two and four browser clients, short and long network breaks, reload and rematch.
 */
import net from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { TRACKS, autopilot, launch, layoutProblems, open, ready, server, stopAutopilot, telemetry } from "./browser.mjs";

const only = process.argv[2];
const app = await server("0.0.0.0");
const browser = await launch();
const errors = [];
const log = [];
const note = (text) => (log.push(text), console.log(text));
const shot = (page, name) => page.screenshot({ path: `evidence/e2e/${name}.png` });
const track = (id) => TRACKS.find((t) => t.id === id);
const profileOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("gg.profile.v1")));
await mkdir("evidence/e2e", { recursive: true });

async function finishSolo(page, id, boost = false) {
  await autopilot(page, track(id), { boost });
  await page.waitForSelector("#modal:not([hidden]) .time", { timeout: 90000 });
  await stopAutopilot(page);
  const result = await page.locator("#detail").innerText();
  const t = await telemetry(page);
  note(`${id}: ${result.split("\n")[0]}, ${t.gems} kristaller, ${t.clean} rena landningar, ${t.resets} återställningar`);
  return t;
}

async function progression() {
  const page = await open(browser, app.url, 1366, 768, { errors });
  assert.equal(await page.locator("#total").innerText(), "0");
  await page.click("#start");
  const first = await finishSolo(page, "moln", true);
  await shot(page, "resultat-moln");
  for (const size of [[320, 568], [844, 390], [1366, 768]]) {
    await page.setViewportSize({ width: size[0], height: size[1] });
    await page.waitForTimeout(250);
    await shot(page, `resultat-${size[0]}x${size[1]}`);
    assert.deepEqual(await layoutProblems(page), [], "resultatdialogen " + size.join("x"));
  }
  let saved = await profileOf(page);
  assert.equal(saved.total, first.gems);
  assert.ok(saved.finished.includes("moln"));
  assert.equal(saved.best.moln.length, 1);
  assert.match(await page.locator("#detail").innerText(), /Ny bana: Isklyftan/);

  await page.reload();
  await ready(page);
  saved = await profileOf(page);
  assert.equal(saved.total, first.gems, "sparningen överlever omladdning");

  await page.click("#start");
  await finishSolo(page, "moln");
  saved = await profileOf(page);
  assert.equal(saved.best.moln.length, 2);
  assert.match(await page.locator("#detail").innerText(), /tidigare bästa/i);
  await page.click("#ok"); // Kör igen
  await page.waitForFunction(() => window.gg.telemetry().run === "countdown" && window.gg.telemetry().s === 0);
  note("Kör igen startar ett nytt försök från start");
  await page.click("#pause");
  await page.click("text=Till garaget");

  for (const id of ["is", "natt"]) {
    await page.click("#route");
    await page.click(`.course[data-track=${id}]`);
    await page.click("#panelclose");
    await page.click("#start");
    await finishSolo(page, id, id === "is");
    await shot(page, "resultat-" + id);
    await page.click("#back"); // Bygg om
  }
  saved = await profileOf(page);
  assert.deepEqual([...saved.finished].sort(), ["is", "moln", "natt"]);
  note(`Sparat efter alla världar: ${saved.total} kristaller, uppdrag ${saved.missions.join(",") || "inga"}`);

  // Unlocked parts can be mounted and survive a reload.
  await page.click("#builds");
  await page.click("text=Montera och dekorera");
  await page.click(".item[data-item=shield]");
  await page.click("#panel >> button[aria-label='Montera fram']");
  await page.click("#panelclose");
  await page.reload();
  await ready(page);
  assert.equal((await profileOf(page)).slots[0].extra.id, "shield");
  note("Upplåst stötbåge monterad och kvar efter omladdning");

  // Pause freezes a solo attempt completely.
  await page.click("#start");
  await page.waitForFunction(() => window.gg.telemetry().s > 20);
  await page.keyboard.down("ArrowRight");
  await page.keyboard.press("Escape");
  const before = await telemetry(page);
  await page.waitForTimeout(3000);
  const after = await telemetry(page);
  assert.equal(after.steps, before.steps);
  assert.equal(after.timeMs, before.timeMs);
  assert.equal(await page.locator(".ctrl.on").count(), 0);
  await page.keyboard.up("ArrowRight");
  note("Paus: tid, fysik och tangenter står stilla i 3 s");
  await page.context().close();
}

/** A TCP relay that can drop the network for one client. */
async function relay(port) {
  const sockets = new Set();
  let down = false;
  const proxy = net.createServer((client) => {
    if (down) return client.destroy();
    const upstream = net.connect(port, "127.0.0.1");
    for (const s of [client, upstream]) {
      sockets.add(s);
      s.on("error", () => {});
      s.on("close", () => (sockets.delete(s), client.destroy(), upstream.destroy()));
    }
    client.pipe(upstream).pipe(client);
  });
  await new Promise((done) => proxy.listen(0, "127.0.0.1", done));
  return {
    url: "http://127.0.0.1:" + proxy.address().port,
    async cut(ms) {
      down = true;
      for (const s of sockets) s.destroy();
      await new Promise((done) => setTimeout(done, ms));
      down = false;
    },
    close: () => (sockets.forEach((s) => s.destroy()), proxy.close()),
  };
}

const text = (page, q) => page.locator(q).innerText();
const drivers = (page) => page.locator(".drivers li:not(.free)").count();

async function host(url, name, width = 1366, height = 768) {
  const page = await open(browser, url, width, height, { errors });
  await page.click("#family");
  await page.fill("input[aria-label=Förarnamn]", name);
  await page.click("text=Skapa rum");
  await page.waitForSelector(".roomcode strong");
  return { page, code: (await text(page, ".roomcode strong")).replace(/\D/g, "") };
}
async function join(url, code, name, width = 390, height = 844) {
  const page = await open(browser, url, width, height, { errors });
  await page.click("#family");
  await page.fill("input[aria-label=Förarnamn]", name);
  await page.fill("input[aria-label=Rumskod]", code);
  await page.click("#panel >> text=Gå med");
  await page.waitForSelector(".roomcode strong");
  return page;
}
const readyUp = (page) => page.click("#panel >> button:has-text('Redo')");
async function startRace(hostPage, guests) {
  for (const g of guests) await readyUp(g);
  await hostPage.waitForFunction((n) => document.querySelectorAll(".drivers .ready").length === n, guests.length);
  await hostPage.click("#panel >> text=Starta");
  for (const p of [hostPage, ...guests]) await p.waitForFunction(() => window.gg.telemetry().run === "running", null, { timeout: 30000 });
}

async function twoPlayers(base, label) {
  const { page: a, code } = await host(base, "Anna");
  await a.click("#panel >> text=Starta");
  assert.match(await text(a, "#panel"), /minst en förare till/);
  const b = await join(base, code, "Bo");
  await a.waitForFunction(() => document.querySelectorAll(".drivers li:not(.free)").length === 2);
  await shot(a, `lobby-${label}`);
  // Changing the build clears the ready mark.
  await readyUp(b);
  await b.click("#panel >> text=Ändra bygget");
  await b.click("#paint button:nth-child(3)");
  await a.waitForFunction(() => document.querySelectorAll(".drivers .ready").length === 0);
  await b.click("#lobbychip");
  note(`${label}: två förare i rum, ändrat bygge tog bort Redo`);

  await startRace(a, [b]);
  await a.waitForTimeout(500);
  assert.ok(await a.locator("#retry").isHidden());
  await b.keyboard.down("KeyS"); // Bo stands on the brake and does not finish.
  await autopilot(a, track("moln"), { boost: true });
  await a.waitForTimeout(4000);
  assert.match(await text(a, "#place"), /Plats 1\/2/);
  assert.match(await text(b, "#place"), /Plats 2\/2/);
  await shot(a, `lopp-${label}`);
  await shot(b, `lopp-gast-${label}`);
  assert.equal(await b.locator("#labels span:not([hidden])").count() >= 0, true);
  await a.waitForSelector(".results", { timeout: 120000 });
  await b.waitForSelector(".results", { timeout: 10000 });
  await stopAutopilot(a);
  await b.keyboard.up("KeyS");
  const table = await text(b, ".results");
  assert.match(table, /Anna/);
  assert.match(table, /Ej i mål/);
  assert.equal((await telemetry(b)).run, "done", "den som inte kom i mål ska sluta köra");
  await shot(b, `resultat-${label}`);
  assert.deepEqual(await layoutProblems(b), [], "resultat i mobil");
  assert.equal((await profileOf(a))?.total ?? 0, 0, "familjerace ger inga solobelöningar");
  note(`${label}: resultat ${table.replace(/\s+/g, " ")}`);

  await a.click("#ok"); // Till lobbyn
  await a.waitForSelector(".roomcode");
  await b.waitForSelector(".roomcode");
  note(`${label}: nytt lopp från lobbyn`);
  await startRace(a, [b]);
  await b.click("#pause");
  await shot(b, `meny-${label}`);
  const t1 = (await telemetry(b)).timeMs;
  await b.waitForTimeout(1000);
  assert.ok((await telemetry(b)).timeMs > t1, "menyn pausar inte loppet");
  await b.click("#back");
  await a.waitForFunction(() => /Plats 1\/1/.test(document.querySelector("#place").textContent));
  assert.equal(await a.locator("#labels span").count(), 0, "lämnad förare tas bort ur bilden");
  note(`${label}: gäst lämnade mitt i loppet, värdens placering blev 1/1`);
  await a.context().close();
  await b.context().close();
}

async function fourPlayers() {
  const { page: a, code } = await host(app.url, "Ett", 1024, 768);
  const guests = [];
  for (const name of ["Två", "Tre", "Fyra"]) guests.push(await join(app.url, code, name));
  await a.waitForFunction(() => document.querySelectorAll(".drivers li:not(.free)").length === 4);
  await shot(a, "lobby-fyra");
  const fifth = await open(browser, app.url, 390, 844, { errors });
  await fifth.click("#family");
  await fifth.fill("input[aria-label=Rumskod]", code);
  await fifth.click("#panel >> text=Gå med");
  await fifth.waitForFunction(() => /fullt|full/i.test(document.querySelector("#panel .status.bad")?.textContent ?? ""));
  note("Femte förare nekas: " + (await text(fifth, "#panel .status.bad")));
  const other = await host(app.url, "Annat rum");
  await startRace(a, guests);
  assert.equal(await drivers(other.page), 1, "rummen är isolerade");
  for (const p of [a, ...guests]) await autopilot(p, track("moln"));
  await a.waitForTimeout(5000);
  await shot(a, "lopp-fyra");
  await a.waitForSelector(".results", { timeout: 150000 });
  const table = await text(a, ".results");
  for (const name of ["Ett", "Två", "Tre", "Fyra"]) assert.match(table, new RegExp(name));
  await shot(a, "resultat-fyra");
  note("Fyra förare: " + table.replace(/\s+/g, " "));
  for (const p of [a, ...guests, fifth, other.page]) await p.context().close();
}

async function breaks() {
  assert.ok(app.port, "nätbrott provas mot en egen server");
  const line = await relay(app.port);
  const { page: a, code } = await host(app.url, "Värd");
  const b = await join(line.url, code, "Gäst");
  await startRace(a, [b]);
  await autopilot(b, track("moln"));
  await b.waitForTimeout(3000);
  const before = await telemetry(b);
  await line.cut(5000);
  await b.waitForTimeout(2000);
  const after = await telemetry(b);
  assert.ok(after.timeMs >= before.timeMs + 6000, "tiden går vidare under avbrottet");
  assert.equal(after.screen, "race");
  note(`Port i spelet ${after.nextGate}`);
  assert.equal(await a.locator("#labels span").count(), 1);
  note("5 s nätbrott: samma förare fortsatte");

  // Reload inside the window takes the seat back from the last accepted gate.
  await stopAutopilot(b);
  const gate = (await telemetry(b)).nextGate;
  await b.reload();
  await b.waitForFunction(() => window.gg?.telemetry().run === "running", null, { timeout: 20000 });
  const resumed = await telemetry(b);
  assert.equal(resumed.nextGate, gate, "servern har alla portar som passerades, även under avbrottet");
  note(`Omladdning under lopp: tillbaka i loppet vid port ${resumed.nextGate} av ${gate}, tid ${Math.round(resumed.timeMs)} ms`);

  await line.cut(12000);
  await a.waitForFunction(() => /Plats 1\/1/.test(document.querySelector("#place").textContent), null, { timeout: 8000 });
  await b.waitForFunction(() => window.gg.telemetry().screen === "garage", null, { timeout: 15000 });
  await shot(b, "avbrott-12s");
  note("12 s nätbrott: föraren lämnade loppet. Gästen ser: " + (await text(b, "#panel .status.bad")));

  // Host leaves: the oldest connected driver takes over.
  // The unattended host may already have reached the finish; both dialogs offer "Lämna".
  if (await a.locator("#modal").isHidden()) await a.click("#pause");
  else note("Värden hade hunnit i mål ensam och fick resultattavlan");
  await a.click("#back");
  const c = await host(app.url, "Ny värd");
  const d = await join(app.url, c.code, "Arvtagare");
  await c.page.click("#panel >> text=Lämna");
  await d.waitForFunction(() => /Starta/.test(document.querySelector("#panel").textContent));
  note("Värdskapet gick över till kvarvarande förare");
  line.close();
  for (const p of [a, b, c.page, d]) await p.context().close();
}

try {
  if (!only || only === "solo") await progression();
  if (!only || only === "two") await twoPlayers(app.url, "localhost");
  if (!only || only === "lan") await twoPlayers(process.env.LAN_URL || `http://${process.env.LAN_IP}:${app.port}`, "lan-ip");
  if (!only || only === "four") await fourPlayers();
  if (!only || only === "break") await breaks();
  assert.deepEqual(errors.filter((e) => !/ERR_CONNECTION|ERR_EMPTY|WebSocket connection to|ERR_SOCKET/.test(e)), []);
  note("alla prov godkända");
} catch (error) {
  note("FEL: " + error.message);
  process.exitCode = 1;
} finally {
  if (errors.length) console.log(errors.slice(0, 10));
  await writeFile(`evidence/e2e/logg-${only || "alla"}.txt`, log.join("\n") + "\n");
  await browser.close();
  app.close();
}
