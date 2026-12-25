import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const compose = (...args) =>
  execFileSync("docker", ["compose", ...args], { stdio: "inherit" });
compose("config", "--quiet");
compose("up", "--build", "-d");
const origin = "http://localhost:3456";
for (let n = 0; n < 45; n++) {
  try {
    const health = await fetch(origin + "/healthz", {
      signal: AbortSignal.timeout(1800),
    });
    assert.equal((await health.json()).ok, true);
    assert.match(await (await fetch(origin)).text(), /Gravity Garage/);
    console.log("OK", origin);
    break;
  } catch (err) {
    if (n === 44) {
      compose("logs", "--tail", "60");
      throw err;
    }
    await wait(1000);
  }
}
compose("ps");
