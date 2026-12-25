import { test } from "node:test";
import assert from "node:assert/strict";
import { TRACKS } from "../src/game/content.ts";
import { LANES, mixTrack, xorshift32 } from "../src/game/mix.ts";
import { RAMP_LENGTH, gapAt } from "../src/game/track.ts";

test("K8 xorshift32 är deterministisk och noll ersätts av ett", () => {
  const a = xorshift32(0);
  const b = xorshift32(1);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test("K8 hundra frön per värld ger giltiga, upprepbara placeringar", () => {
  for (const t of TRACKS) {
    const seen = new Set();
    for (let seed = 100000; seed < 100100; seed++) {
      const m = mixTrack(t, seed);
      assert.deepEqual(m, mixTrack(t, seed));
      seen.add(JSON.stringify([m.crates, m.gems]));
      assert.equal(m.crates.length, t.crates.length);
      assert.equal(m.gems.length, t.gems.length);
      assert.deepEqual([m.gaps, m.gates, m.secret], [t.gaps, t.gates, t.secret]);
      for (const [s, x] of m.crates) {
        assert.ok(LANES.includes(x), `${t.id} ${seed} ${s},${x}`);
        assert.equal(gapAt(t, s), -1);
        for (const [a, b] of t.gaps)
          if (x === 0) assert.ok(!(s >= a - RAMP_LENGTH - 45 && s <= a) && !(s >= b && s <= b + 20), `${t.id} ${seed} mitt ${s}`);
        assert.ok(!m.gems.some(([gs, gx]) => Math.abs(gs - s) < 4 && Math.abs(gx - x) < 4), `${t.id} ${seed} kristall ${s}`);
        const near = new Set(m.crates.filter(([o]) => Math.abs(o - s) < 14).map(([, ox]) => ox));
        assert.ok(near.size < 3);
      }
    }
    assert.ok(seen.size > 90);
  }
});
