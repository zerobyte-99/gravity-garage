/** Layout and visibility of every screen at all acceptance resolutions, with screenshots. */
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { launch, layoutProblems, open, server } from "./browser.mjs";

const SIZES = [[320, 568], [390, 844], [844, 390], [915, 412], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]];
/** Isblå Titan with everything unlocked, so locked and unlocked states both get covered elsewhere. */
export const PROFILE = {
  version: 1, active: 0,
  slots: [{ name: "Volt 07", chassis: "titan", wheels: "monster", engine: "v8", booster: "giant", wing: "maxi", paint: 2, mount: "high", extra: { id: "shield", end: "front" }, decal: "snow", rim: "#FFB52E" }, null, null],
  total: 40, finished: ["moln", "is"], secrets: ["is"], missions: ["clean"], best: {}, last: {}, lastAwarded: null, sound: false, reducedMotion: false,
};
const app = await server();
const browser = await launch();
const problems = [];
const errors = [];
const engine = process.env.ENGINE || "chromium";
await mkdir("evidence/ui", { recursive: true });
try {
  for (const [width, height] of SIZES) {
    const page = await open(browser, app.url, width, height, { errors, profile: width === 1366 ? null : PROFILE });
    const tag = `${width}x${height}`;
    const check = async (state) => {
      await page.waitForTimeout(350);
      await page.screenshot({ path: `evidence/ui/${state}-${tag}.png` });
      for (const p of await layoutProblems(page)) problems.push(`${tag} ${state}: ${p}`);
    };
    await check("garage");
    if (await page.locator("#paintbtn").isVisible()) {
      await page.click("#paintbtn");
      await check("farger");
      await page.click("#paint button:nth-child(1)");
    }
    await page.click('#vehicle [data-vehicle="heli"]');
    await check("helikopter");
    await page.click('#vehicle [data-vehicle="plane"]');
    await check("plan");
    await page.click("#wallet");
    await check("verkstad");
    await page.click("#panelclose");
    await page.click('#vehicle [data-vehicle="car"]');
    for (const group of [1, 2, 4]) {
      await page.click(`.part:nth-child(${group})`);
      await check("val" + group);
      await page.click(`.part:nth-child(${group})`);
    }
    await page.click("#builds");
    await check("byggen");
    await page.click("text=Montera och dekorera");
    await page.click(".item[data-item=booster]");
    await check("montera");
    await page.click("#panelclose");
    await page.click("#route");
    // The difficulty choice is the first thing in the panel, even after another panel was scrolled.
    assert.equal(await page.locator("#panelbody").evaluate((e) => e.scrollTop), 0, `${tag} banlistan börjar överst`);
    await check("banor");
    await page.click("#panelclose");
    await page.click("#help");
    await check("hjalp");
    await page.click("#panelclose");
    await page.click("#family");
    await check("familj");
    await page.click("text=Skapa rum");
    await page.waitForSelector(".roomcode");
    await check("lobby");
    await page.click("#panelclose");
    await check("garage-lobby");
    await page.click("#lobbychip");
    await page.click("#panel >> text=Lämna");
    await page.click("#start");
    await page.waitForTimeout(700);
    await check("nedrakning");
    await page.waitForFunction(() => window.gg.telemetry().s > 25);
    await check("lopp");
    await page.click("#pause");
    await check("paus");
    await page.click("#back");
    assert.ok(await page.locator("#garage").isVisible());
    await page.context().close();
    console.log("kontrollerad", tag);
  }
} finally {
  await browser.close();
  app.close();
}
await writeFile("evidence/ui/problems.txt", [...problems, ...errors].join("\n") + "\n");
console.log(problems.join("\n") || "inga layoutfel", errors.length ? errors : "inga webbläsarfel", engine);
assert.deepEqual(problems, []);
assert.deepEqual(errors, []);
