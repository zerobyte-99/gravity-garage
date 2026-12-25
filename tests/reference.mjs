/** Captures the four approved states and writes them beside reference/*.jpg in evidence/jamforelse/. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { launch, open, server } from "./browser.mjs";

const blank = { version: 1, active: 0, slots: [null, null, null], total: 0, finished: [], secrets: [], missions: [], best: {}, last: {}, lastAwarded: null, sound: false, reducedMotion: false };
const ice = { name: "Volt 07", chassis: "titan", wheels: "monster", engine: "v8", booster: "giant", wing: "maxi", paint: 2, mount: "low", extra: null, decal: "07", rim: "std" };
const app = await server();
const browser = await launch();
await mkdir("evidence/jamforelse", { recursive: true });

async function compare(name, width, height, profile, act) {
  const page = await open(browser, app.url, width, height, { profile });
  await page.waitForTimeout(900);
  await act(page);
  const now = await page.screenshot({ type: "jpeg", quality: 90 });
  const reference = await readFile(`reference/${name}.jpg`);
  const sheet = await page.context().newPage();
  const data = (buffer) => "data:image/jpeg;base64," + buffer.toString("base64");
  const url = await sheet.evaluate(async ([a, b, w, h]) => {
    const load = (src) => new Promise((done) => Object.assign(new Image(), { onload() { done(this); }, src }));
    const canvas = Object.assign(document.createElement("canvas"), { width: w * 2 + 12, height: h + 28 });
    const c = canvas.getContext("2d");
    c.fillStyle = "#fff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(await load(a), 0, 28, w, h);
    c.drawImage(await load(b), w + 12, 28, w, h);
    c.fillStyle = "#000";
    c.font = "18px sans-serif";
    c.fillText("Godkänd referens", 6, 20);
    c.fillText("Spelet nu", w + 18, 20);
    return canvas.toDataURL("image/jpeg", 0.9);
  }, [data(reference), data(now), width, height]);
  await writeFile(`evidence/jamforelse/${name}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  await page.context().close();
  console.log("evidence/jamforelse/" + name + ".jpg");
}

const drive = (boost) => async (page) => {
  await page.click("#start");
  await page.waitForFunction(() => window.gg.telemetry().run === "running");
  if (boost) await page.keyboard.down("Space");
  await page.waitForFunction(() => window.gg.telemetry().s > 45);
};
try {
  await compare("garage", 1366, 768, blank, async () => {});
  await compare("drive", 1366, 768, blank, drive(false));
  await compare("upgrades", 390, 844, { ...blank, slots: [ice, null, null] }, async () => {});
  await compare("touch", 844, 390, { ...blank, slots: [ice, null, null] }, drive(true));
} finally {
  await browser.close();
  app.close();
}
