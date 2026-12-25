import { PROTOCOL } from "../src/game/protocol.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { Rooms } from "../server/rooms.ts";
import { makeServer } from "../server/index.mjs";
import { TRACKS } from "../src/game/content.ts";

function harness() {
  let now = 1000;
  let codes = 34598;
  const rooms = new Rooms(() => now, () => String(codes++).padStart(6, "0"));
  const client = () => {
    const inbox = [];
    const c = rooms.connect((t) => inbox.push(JSON.parse(t)));
    let seq = 0;
    let race;
    const api = {
      c,
      inbox,
      send(type, payload = {}, extra = {}) {
        now += 30;
        c.receive(JSON.stringify({ v: PROTOCOL, type, seq: ++seq, payload, raceId: race, ...extra }));
      },
      raw: (t) => c.receive(t),
      last(type) {
        const m = inbox.filter((x) => x.type === type).at(-1);
        if (type === "prepare" && m) race = m.payload.raceId;
        return m?.payload;
      },
    };
    return api;
  };
  return { rooms, client, advance: (ms) => ((now += ms), rooms.tick()), now: () => now };
}
function lobby(h, n = 2) {
  const host = h.client();
  host.send("create", { name: "Nova", trackId: "moln" });
  const code = host.last("welcome").roomId;
  const others = [];
  for (let i = 1; i < n; i++) {
    const c = h.client();
    c.send("join", { code, name: "" });
    others.push(c);
  }
  return { host, others, all: [host, ...others], code };
}
function startRace(h, l) {
  for (const o of l.others) o.send("ready", { value: true });
  l.host.send("start");
  for (const c of l.all) {
    assert.ok(c.last("prepare"));
    c.send("loaded");
  }
  h.advance(3100);
}
/** Drives a player along the course in plausible poses and passes the gates in order. */
function race(h, players, penalties = []) {
  const track = TRACKS[0];
  penalties.forEach((n, i) => {
    for (let k = 0; k < n; k++) players[i].send("event", { kind: "reset", id: 0 });
  });
  let s = 0;
  let gate = 0;
  while (gate < track.gates.length) {
    s = Math.min(track.gates[gate], s + 30);
    h.advance(1000);
    for (const p of players) p.send("pose", { s, position: [0, 1, -s], quaternion: [0, 0, 0, 1], velocity: [0, 0, -30], boost: false });
    if (s === track.gates[gate]) {
      for (const p of players) p.send("event", { kind: "gate", id: gate });
      gate++;
    }
  }
}

test("N1 två rum, fel kod, fullt rum, pågående lopp och endast värden startar", () => {
  const h = harness();
  const a = lobby(h, 4);
  const b = lobby(h, 2);
  assert.notEqual(a.code, b.code);
  assert.match(a.code, /^\d{6}$/);
  assert.equal(a.host.last("lobby").players.length, 4);
  assert.equal(b.host.last("lobby").players.length, 2);
  assert.deepEqual(a.host.last("lobby").players.map((p) => p.name), ["Nova", "Förare 1", "Förare 2", "Förare 3"]);
  const fifth = h.client();
  fifth.send("join", { code: a.code, name: "Sen" });
  assert.equal(fifth.last("error").code, "full");
  fifth.send("join", { code: "999999", name: "Sen" });
  assert.equal(fifth.last("error").code, "bad-code");
  fifth.send("join", { code: b.code, name: "<b>x</b>" });
  assert.equal(fifth.last("error").code, "name");
  b.others[0].send("start");
  assert.equal(b.others[0].last("error").code, "not-host");
  b.host.send("start");
  assert.equal(b.host.last("error").code, "not-ready");
  startRace(h, b);
  fifth.send("join", { code: b.code, name: "Sen" });
  assert.equal(fifth.last("error").code, "running");
});

test("N1 ändrat bygge ersätter bygget och kräver ny redo-markering", () => {
  const h = harness();
  const l = lobby(h);
  l.others[0].send("ready", { value: true });
  l.others[0].send("ready", { value: false, build: { chassis: "titan" } });
  const p = l.host.last("lobby").players[1];
  assert.equal(p.ready, false);
  assert.equal(p.build.chassis, "titan");
});

test("N3 gemensam sortering med straff, inga dubbletter och nytt lopp", () => {
  const h = harness();
  const l = lobby(h);
  startRace(h, l);
  race(h, l.all, [2, 0]);
  const { results } = l.host.last("finished");
  assert.deepEqual(results.map((r) => r.name), ["Förare 1", "Nova"]);
  assert.equal(results[1].penaltyMs, 4000);
  assert.equal(results[1].timeMs - results[0].timeMs >= 3900, true);
  assert.deepEqual(results.map((r) => r.place), [1, 2]);
  l.host.send("event", { kind: "gate", id: 6 });
  assert.equal(l.host.inbox.filter((m) => m.type === "finished").length, 1);
  l.others[0].send("rematch");
  assert.equal(l.host.last("lobby").state, "lobby");
});

test("N3 efter första målgång markeras övriga Ej i mål efter 45 s, annars senast 180 s", () => {
  const h = harness();
  const l = lobby(h);
  startRace(h, l);
  race(h, [l.host]);
  assert.equal(l.host.last("finished"), undefined);
  h.advance(45_001);
  const { results } = l.host.last("finished");
  assert.deepEqual(results.map((r) => r.finished), [true, false]);
  const idle = lobby(h);
  startRace(h, idle);
  h.advance(180_001);
  assert.ok(idle.host.last("finished").results.every((r) => !r.finished));
});

test("N4 kort avbrott återupptar samma förare, långt avbrott lämnar och värdskapet flyttas", () => {
  const h = harness();
  const l = lobby(h);
  startRace(h, l);
  const { playerId, token } = l.host.last("welcome");
  l.host.c.close();
  h.advance(5000);
  const back = h.client();
  back.send("resume", { token });
  assert.equal(back.last("welcome").playerId, playerId);
  assert.ok(back.last("countdown").startAt < h.now());
  back.c.close();
  h.advance(10_001);
  assert.equal(l.others[0].last("lobby").players.length, 1);
  assert.equal(l.others[0].last("lobby").hostId, l.others[0].last("welcome").playerId);
  const late = h.client();
  late.send("resume", { token });
  assert.equal(late.last("error").code, "expired");
  l.others[0].c.close();
  h.advance(10_001);
  assert.equal(h.rooms.size, 0);
});

test("N4 laddning som tar över 20 s avbryts till lobbyn med orsak", () => {
  const h = harness();
  const l = lobby(h);
  l.others[0].send("ready", { value: true });
  l.host.send("start");
  h.advance(20_001);
  assert.equal(l.host.last("lobby").state, "lobby");
  assert.match(l.host.last("lobby").notice, /tid/);
});

test("N5 ogiltiga, upprepade och fel ordnade meddelanden ändrar inget", () => {
  const h = harness();
  const l = lobby(h);
  startRace(h, l);
  const [a, b] = l.all;
  const pose = (s, x = -s) => ({ s, position: [0, 1, x], quaternion: [0, 0, 0, 1], velocity: [0, 0, -30], boost: false });
  h.advance(1000);
  a.send("pose", pose(30));
  a.send("event", { kind: "gate", id: 3 });
  a.send("event", { kind: "gate", id: 0, playerId: "annan" });
  assert.equal(a.last("progress").gate, 1);
  a.send("pose", pose(500));
  a.send("event", { kind: "gate", id: 1 });
  assert.equal(a.last("progress").gate, 1, "teleport ignored");
  a.send("pose", { ...pose(40), velocity: [0, 0, 1e9] });
  assert.equal(a.last("error").code, "invalid");
  a.send("event", { kind: "gem", id: 999 });
  a.raw("{not json");
  a.raw(JSON.stringify({ v: PROTOCOL + 1, type: "ready", seq: 999, payload: {} }));
  a.raw("x".repeat(9000));
  a.raw(JSON.stringify({ v: PROTOCOL, type: "event", seq: 1, payload: { kind: "reset" }, raceId: l.host.last("prepare").raceId }));
  assert.equal(a.last("progress").penaltyMs, 0, "replayed seq ignored");
  assert.equal(b.inbox.filter((m) => m.type === "progress").length, 0);
  h.advance(1100);
  h.rooms.snapshots();
  assert.equal(b.last("snapshot").players[0].s, 30);
  a.send("event", { kind: "reset", id: 0 });
  assert.equal(a.last("progress").penaltyMs, 2000, "still accepts valid messages");
});

test("N5 hastighetsgräns på 40 meddelanden per sekund", () => {
  const h = harness();
  const c = h.client();
  for (let i = 1; i <= 60; i++) c.raw(JSON.stringify({ v: PROTOCOL, type: "ping", seq: i, payload: { clientTime: i } }));
  assert.equal(c.inbox.filter((m) => m.type === "pong").length, 40);
  assert.equal(c.inbox.filter((m) => m.type === "error").length, 1);
});

test("/ws finns på samma port, kräver samma origin och svarar på ping", async () => {
  const app = makeServer();
  app.listen(0, "0.0.0.0");
  await once(app, "listening");
  const port = app.address().port;
  try {
    const bad = new WebSocket(`ws://localhost:${port}/ws`, { origin: "http://evil.example" });
    await assert.rejects(once(bad, "open"));
    const ws = new WebSocket(`ws://localhost:${port}/ws`, { origin: `http://localhost:${port}` });
    await once(ws, "open");
    ws.send(JSON.stringify({ v: PROTOCOL, type: "ping", seq: 1, payload: { clientTime: 5 } }));
    const [data] = await once(ws, "message");
    assert.equal(JSON.parse(data).payload.clientTime, 5);
    ws.close();
  } finally {
    app.close();
  }
});

test("N4 portar som passerats under ett avbrott godkänns efter återanslutning, annars inte", () => {
  const h = harness();
  const l = lobby(h);
  startRace(h, l);
  const { token } = l.host.last("welcome");
  const track = TRACKS[0];
  const pose = (c, s) => c.send("pose", { s, position: [0, 1, -s], quaternion: [0, 0, 0, 1], velocity: [0, 0, -30], boost: false });
  h.advance(4000);
  pose(l.host, 10);
  // Without a break, a gate far behind the car is still refused.
  h.advance(8000);
  pose(l.host, track.gates[1] + 60);
  l.host.send("event", { kind: "gate", id: 0 });
  assert.equal(l.host.last("progress")?.gate ?? 0, 0);
  l.host.c.close();
  h.advance(5000);
  const back = h.client();
  back.send("resume", { token });
  back.last("prepare");
  h.advance(500);
  pose(back, (track.gates[1] + track.gates[2]) / 2);
  back.send("event", { kind: "gate", id: 0 });
  back.send("event", { kind: "gate", id: 1 });
  assert.equal(back.last("progress").gate, 2);
  back.send("event", { kind: "gate", id: 2 });
  assert.equal(back.last("progress").gate, 2, "en port framför bilen godkänns inte");
});

test("H5 värdens fordon gäller för alla i rummet", () => {
  const h = harness();
  const host = h.client();
  host.send("create", { name: "Nova", trackId: "moln", build: { vehicle: "heli" } });
  const guest = h.client();
  guest.send("join", { code: host.last("welcome").roomId, name: "Bil", build: { vehicle: "car" } });
  assert.equal(host.last("lobby").vehicle, "heli");
  guest.send("ready", { value: true, build: { vehicle: "car" } });
  host.send("start");
  assert.deepEqual(host.last("prepare").builds.map((x) => x.build.vehicle), ["heli", "heli"]);
});

test("H6 en sida från förra versionen får inte vara med", () => {
  const h = harness();
  const old = h.client();
  old.raw(JSON.stringify({ v: 1, type: "create", seq: 1, payload: { name: "Gammal", trackId: "moln" } }));
  assert.equal(old.last("error").code, "invalid");
  assert.equal(old.last("welcome"), undefined);
});
