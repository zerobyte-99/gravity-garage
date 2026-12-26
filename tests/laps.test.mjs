import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { laps } from "./laps.mjs";

test("L1 Normal ger samma varv som 1.1.0 med bil och helikopter", async () => {
  assert.deepEqual(await laps(), JSON.parse(await readFile(new URL("./fixtures/laps-1.1.0.json", import.meta.url), "utf8")));
});
