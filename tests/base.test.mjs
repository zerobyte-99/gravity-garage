import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { makeServer } from "../server/index.mjs";
import R from "@dimforge/rapier3d-compat";
import courses from "../content/tracks.json" with { type: "json" };
import parts from "../content/parts.json" with { type: "json" };
test("18 banor i 8 världar med giltiga banobjekt; de tre första är oförändrade", () => {
  assert.equal(courses.length, 18);
  assert.deepEqual(courses.slice(0, 3).map((t) => [t.id, t.length, t.gems.length, t.crates.length, t.gaps.length]), [["moln", 560, 17, 10, 3], ["is", 640, 17, 10, 3], ["natt", 720, 17, 10, 3]]);
  assert.equal(new Set(courses.map((t) => t.id)).size, courses.length);
  assert.equal(new Set(courses.map((t) => t.mission)).size, courses.length, "varje bana har ett eget uppdrag");
  assert.equal(new Set(courses.map((t) => t.world)).size, 8);
  for (const t of courses) {
    assert.equal(t.gates.at(-1), t.length);
    assert.deepEqual(t.gates, [...t.gates].sort((a, b) => a - b));
    assert.ok(t.length < 1900, "servern godtar positioner upp till 2000 m");
    assert.ok(t.gaps.length >= 3 && t.gems.length >= 17 && t.crates.length >= 10);
    assert.deepEqual(
      t.medalSeconds,
      [...t.medalSeconds].sort((a, b) => a - b),
    );
    for (const [s, x] of [...t.gems, ...t.crates, t.secret])
      assert.ok(s > 0 && s < t.length && Math.abs(x) <= 8, `${t.id} ${s},${x}`);
    for (const [s] of [...(t.pads ?? []), ...(t.movers ?? [])])
      assert.ok(!t.gaps.some(([a, b]) => s > a - 24 && s <= b), `${t.id} platta eller rörlig låda vid hopp ${s}`);
    for (const [a, b] of t.gaps) {
      assert.ok(a >= 24 && b > a && b < t.length);
      assert.ok(!t.crates.some(([s]) => s > a - 24 && s <= b));
      assert.ok(!t.gates.some((s) => s >= a && s <= b));
    }
  }
});
test("243 grundbyggen, unika id och startvikt", () => {
  const groups = ["chassis", "wheels", "engines", "boosters", "wings"];
  assert.equal(
    groups.reduce((a, k) => a * parts[k].filter((x) => !x.unlock).length, 1),
    243,
  );
  const ids = [...groups, "extras"].flatMap((k) => parts[k].map((p) => p.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(
    parts.chassis[0].kg +
      4 * parts.wheels[0].kgEach +
      parts.engines[0].kg +
      parts.boosters[0].kg +
      parts.wings[0].kg,
    743,
  );
});
test("Rapier laddar och skapar ett fyrhjuligt fordon", async () => {
  await R.init();
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  try {
    const chassis = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(0, 2, 0),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(1, 0.3, 2).setMass(743),
      chassis,
    );
    const controller = world.createVehicleController(chassis);
    controller.indexUpAxis = 1;
    controller.setIndexForwardAxis = 2;
    for (const x of [-1.4, 1.4])
      for (const z of [-1.66, 1.59])
        controller.addWheel(
          { x, y: 0, z },
          { x: 0, y: -1, z: 0 },
          { x: 1, y: 0, z: 0 },
          0.42,
          0.72,
        );
    assert.equal(controller.numWheels(), 4);
    controller.updateVehicle(1 / 60);
    world.step();
    assert.ok(chassis.translation().y < 2);
  } finally {
    world.free();
  }
});
test("Servern levererar byggd app och lokala resurser men inga källfiler", async () => {
  const app = makeServer();
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  try {
    const get = (path) =>
      fetch("http://127.0.0.1:" + app.address().port + path);
    assert.equal((await (await get("/healthz")).json()).ok, true);
    assert.match(await (await get("/")).text(), /Gravity Garage/);
    for (const url of [
      "/fonts/Body.woff2",
      "/art/molnpasset.png",
      "/art/gg.svg",
    ])
      assert.equal((await get(url)).status, 200);
    for (const url of [
      "/preview.html",
      "/package.json",
      "/src/main.ts",
      "/AGENTS.md",
    ])
      assert.equal((await get(url)).status, 404);
  } finally {
    app.close();
  }
});
