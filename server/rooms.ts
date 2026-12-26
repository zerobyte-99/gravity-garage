/**
 * In-memory family race rooms. The server owns the lobby, start, gate order, penalties,
 * finish times and placing; each client simulates its own car. No sockets or timers here,
 * so every rule can be tested with a fake clock.
 */
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { TRACKS, trackById, type Track } from "../src/game/content.ts";
import { sanitizeBuild, type Build, type Vehicle } from "../src/game/rules.ts";
import { LEVELS, asLevel, type Level } from "../src/game/level.ts";
import {
  AFTER_FIRST_MS, COUNTDOWN_MS, LOAD_TIMEOUT_MS, MAX_BYTES, MAX_PER_SECOND, MAX_PLAYERS, MAX_ROOMS,
  NAME_PATTERN, PROTOCOL, RACE_LIMIT_MS, RECONNECT_MS, type ErrorCode, type Pose, type RoomState,
  type ServerMessages, type Standing,
} from "../src/game/protocol.ts";

type Send = (text: string) => void;
interface Player {
  id: string; token: string; name: string; build: Build; ready: boolean; loaded: boolean;
  client: Client | null; goneAt: number | null; joined: number;
  pose: Pose | null; poseAt: number; gate: number; gems: Set<number>; resets: number; respawn: boolean;
  /** Set on resume: the next checked pose tells how far the car drove while unreachable. */
  catchUp: boolean; passed: number;
  timeMs: number | null;
}
interface Room {
  code: string; vehicle: Vehicle; level: Level; trackId: string; hostId: string; state: RoomState; players: Player[];
  raceId: string; loadingSince: number; startAt: number; firstFinishAt: number | null;
  results: Standing[] | null; notice: string | null;
}
const finite = (a: unknown, n: number, limit: number): a is number[] =>
  Array.isArray(a) && a.length === n && a.every((v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= limit);

export class Client {
  room: Room | null = null;
  player: Player | null = null;
  private seq = 0;
  private windowStart = 0;
  private used = 0;
  private readonly rooms: Rooms;
  readonly send: Send;
  constructor(rooms: Rooms, send: Send) {
    this.rooms = rooms;
    this.send = send;
  }
  emit<K extends keyof ServerMessages>(type: K, payload: ServerMessages[K]): void {
    this.send(JSON.stringify({ v: PROTOCOL, type, payload, roomId: this.room?.code, raceId: this.room?.raceId || undefined }));
  }
  fail(code: ErrorCode, retryable = true): void {
    this.emit("error", { code, retryable });
  }
  receive(text: string): void {
    const now = this.rooms.now();
    if (now - this.windowStart >= 1000) {
      this.windowStart = now;
      this.used = 0;
    }
    if (++this.used > MAX_PER_SECOND) {
      if (this.used === MAX_PER_SECOND + 1) this.fail("rate");
      return;
    }
    if (Buffer.byteLength(text) > MAX_BYTES) return this.fail("invalid", false);
    let message: { v?: unknown; type?: unknown; seq?: unknown; payload?: unknown; raceId?: unknown };
    try {
      message = JSON.parse(text);
    } catch {
      return this.fail("invalid", false);
    }
    if (!message || typeof message !== "object" || message.v !== PROTOCOL || typeof message.type !== "string") return this.fail("invalid", false);
    if (typeof message.seq !== "number" || !Number.isSafeInteger(message.seq)) return this.fail("invalid", false);
    // Duplicates and replays have no effect.
    if (message.seq <= this.seq) return;
    this.seq = message.seq;
    const payload = message.payload;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return this.fail("invalid", false);
    this.rooms.handle(this, message.type, payload as Record<string, unknown>, typeof message.raceId === "string" ? message.raceId : null);
  }
  close(): void {
    this.rooms.disconnect(this);
  }
}

export class Rooms {
  private readonly rooms = new Map<string, Room>();
  readonly now: () => number;
  private readonly code: () => string;
  constructor(now: () => number = Date.now, code: () => string = () => String(randomInt(0, 1_000_000)).padStart(6, "0")) {
    this.now = now;
    this.code = code;
  }
  connect(send: Send): Client {
    return new Client(this, send);
  }
  get size(): number {
    return this.rooms.size;
  }

  handle(client: Client, type: string, p: Record<string, unknown>, raceId: string | null): void {
    if (type === "ping") {
      if (typeof p.clientTime !== "number" || !Number.isFinite(p.clientTime)) return client.fail("invalid", false);
      return client.emit("pong", { clientTime: p.clientTime, serverTime: this.now() });
    }
    if (type === "create" || type === "join" || type === "resume") {
      if (client.room) this.leave(client);
      if (type === "create") return this.create(client, p);
      if (type === "join") return this.join(client, p);
      return this.resume(client, p);
    }
    const room = client.room;
    const player = client.player;
    if (!room || !player) return client.fail("expired", false);
    if (type === "leave") return this.leave(client);
    if (type === "ready" && room.state === "lobby") {
      if (p.build !== undefined) player.build = { ...sanitizeBuild(p.build), vehicle: room.vehicle, tune: [0, 0, 0] };
      player.ready = p.value === true;
      return this.broadcastLobby(room);
    }
    if (type === "start" && room.state === "lobby") return this.start(client, room);
    if (type === "rematch" && room.state === "results") return this.toLobby(room, null);
    // Race messages must belong to the current race.
    if (raceId !== room.raceId) return;
    if (type === "loaded" && room.state === "loading") {
      player.loaded = true;
      return this.maybeCountdown(room);
    }
    if (room.state !== "racing" || player.timeMs !== null || this.now() < room.startAt) return;
    if (type === "pose") return this.pose(client, room, player, p);
    if (type === "event") return this.event(client, room, player, p);
  }

  private name(raw: unknown, room: Room | null): string | null {
    if (raw === undefined || raw === "") {
      for (let i = 1; i <= MAX_PLAYERS; i++) if (!room?.players.some((x) => x.name === "Förare " + i)) return "Förare " + i;
    }
    const name = typeof raw === "string" ? raw.trim() : "";
    return NAME_PATTERN.test(name) ? name : null;
  }

  private addPlayer(client: Client, room: Room, name: string, build: unknown): void {
    const player: Player = {
      id: randomUUID(), token: randomBytes(18).toString("base64url"), name, build: { ...sanitizeBuild(build), vehicle: room.vehicle, tune: [0, 0, 0] },
      ready: false, loaded: false, client, goneAt: null, joined: this.now(), pose: null, poseAt: 0,
      gate: 0, gems: new Set(), resets: 0, respawn: false, catchUp: false, passed: 0, timeMs: null,
    };
    room.players.push(player);
    client.room = room;
    client.player = player;
    client.emit("welcome", { playerId: player.id, token: player.token, roomId: room.code });
  }

  private create(client: Client, p: Record<string, unknown>): void {
    if (this.rooms.size >= MAX_ROOMS) return client.fail("busy");
    const name = this.name(p.name, null);
    if (!name) return client.fail("name");
    if (!TRACKS.some((t) => t.id === p.trackId)) return client.fail("invalid", false);
    let code = this.code();
    for (let i = 0; this.rooms.has(code) && i < 50; i++) code = this.code();
    if (this.rooms.has(code)) return client.fail("busy");
    // The host's vehicle decides for everyone: car and helicopter times cannot be compared.
    const room: Room = { code, vehicle: sanitizeBuild(p.build).vehicle, level: asLevel(p.level), trackId: p.trackId as string, hostId: "", state: "lobby", players: [], raceId: "", loadingSince: 0, startAt: 0, firstFinishAt: null, results: null, notice: null };
    this.rooms.set(code, room);
    this.addPlayer(client, room, name, p.build);
    room.hostId = client.player!.id;
    this.broadcastLobby(room);
  }

  private join(client: Client, p: Record<string, unknown>): void {
    const room = typeof p.code === "string" ? this.rooms.get(p.code) : undefined;
    if (!room) return client.fail("bad-code");
    if (room.state !== "lobby") return client.fail("running");
    if (room.players.length >= MAX_PLAYERS) return client.fail("full");
    const name = this.name(p.name, room);
    if (!name) return client.fail("name");
    this.addPlayer(client, room, name, p.build);
    if (!room.players.some((x) => x.id === room.hostId)) room.hostId = client.player!.id;
    this.broadcastLobby(room);
  }

  private resume(client: Client, p: Record<string, unknown>): void {
    for (const room of this.rooms.values()) {
      const player = room.players.find((x) => x.token === p.token);
      if (!player) continue;
      if (player.client) player.client.room = player.client.player = null;
      player.client = client;
      player.goneAt = null;
      player.catchUp = room.state === "racing";
      client.room = room;
      client.player = player;
      client.emit("welcome", { playerId: player.id, token: player.token, roomId: room.code });
      this.broadcastLobby(room);
      if (room.state === "loading") client.emit("prepare", this.preparation(room));
      if (room.state === "racing") {
        client.emit("prepare", this.preparation(room));
        client.emit("countdown", { raceId: room.raceId, startAt: room.startAt });
        client.emit("progress", { gate: player.gate, penaltyMs: player.resets * LEVELS[room.level].penalty, timeMs: player.timeMs });
      }
      if (room.results) client.emit("finished", { results: room.results });
      return;
    }
    client.fail("expired", false);
  }

  disconnect(client: Client): void {
    const player = client.player;
    if (!player || player.client !== client) return;
    player.client = null;
    player.goneAt = this.now();
    client.player = null;
    const room = client.room!;
    client.room = null;
    this.broadcastLobby(room);
  }

  leave(client: Client): void {
    const room = client.room;
    const player = client.player;
    client.room = client.player = null;
    if (room && player) this.remove(room, player);
  }

  private remove(room: Room, player: Player): void {
    room.players = room.players.filter((x) => x !== player);
    if (!room.players.length) {
      this.rooms.delete(room.code);
      return;
    }
    if (room.hostId === player.id) {
      const next = [...room.players].sort((a, b) => Number(!a.client) - Number(!b.client) || a.joined - b.joined)[0]!;
      room.hostId = next.id;
    }
    this.broadcastLobby(room);
    if (room.state === "loading") this.maybeCountdown(room);
    if (room.state === "racing") this.maybeFinish(room);
  }

  private start(client: Client, room: Room): void {
    if (client.player!.id !== room.hostId) return client.fail("not-host");
    if (room.players.length < 2) return client.fail("too-few");
    // The host presses Start instead of Ready.
    if (!room.players.every((x) => x.client && (x.ready || x.id === room.hostId))) return client.fail("not-ready");
    room.state = "loading";
    room.raceId = randomUUID();
    room.loadingSince = this.now();
    room.results = null;
    room.notice = null;
    room.firstFinishAt = null;
    for (const x of room.players) {
      x.loaded = false;
      x.pose = null;
      x.gate = 0;
      x.gems = new Set();
      x.resets = 0;
      x.respawn = false;
      x.catchUp = false;
      x.passed = 0;
      x.timeMs = null;
    }
    this.broadcastLobby(room);
    for (const x of room.players) x.client?.emit("prepare", this.preparation(room));
  }

  private preparation(room: Room): ServerMessages["prepare"] {
    return { raceId: room.raceId, trackId: room.trackId, level: room.level, builds: room.players.map(info) };
  }

  private maybeCountdown(room: Room): void {
    if (room.state !== "loading" || !room.players.every((x) => x.loaded)) return;
    room.state = "racing";
    room.startAt = this.now() + COUNTDOWN_MS;
    for (const x of room.players) x.poseAt = room.startAt;
    this.broadcastLobby(room);
    for (const x of room.players) x.client?.emit("countdown", { raceId: room.raceId, startAt: room.startAt });
  }

  private pose(client: Client, room: Room, player: Player, p: Record<string, unknown>): void {
    const track = trackById(room.trackId);
    if (typeof p.s !== "number" || !Number.isFinite(p.s) || p.s < -60 || p.s > track.length + 120) return client.fail("invalid", false);
    if (!finite(p.position, 3, 2000) || !finite(p.quaternion, 4, 1.01) || !finite(p.velocity, 3, 120)) return client.fail("invalid", false);
    if (Math.abs(-p.position[2]! - p.s) > 2) return client.fail("invalid", false);
    const now = this.now();
    if (player.pose) {
      // Maximum speed with slack for delayed packets; a respawn may only jump backwards.
      const allowed = (70 * Math.max(0, now - player.poseAt)) / 1000 + 20;
      const moved = p.s - player.pose.s;
      if (moved > allowed || (!player.respawn && moved < -allowed)) return;
    } else if (p.s > (70 * Math.max(0, now - room.startAt)) / 1000 + 25) return;
    player.pose = { s: p.s, position: p.position, quaternion: p.quaternion, velocity: p.velocity, boost: p.boost === true };
    player.poseAt = now;
    player.respawn = false;
    if (player.catchUp) {
      player.passed = p.s;
      player.catchUp = false;
    }
  }

  private event(client: Client, room: Room, player: Player, p: Record<string, unknown>): void {
    const track: Track = trackById(room.trackId);
    const id = p.id;
    if (p.kind === "reset") {
      player.resets++;
      player.respawn = true;
    } else if (p.kind === "gem") {
      if (!Number.isInteger(id) || !track.gems[id as number]) return client.fail("invalid", false);
      const s = track.gems[id as number]![0];
      if (!player.pose || (Math.abs(player.pose.s - s) > 25 && s > player.passed)) return;
      player.gems.add(id as number);
      return;
    } else if (p.kind === "gate") {
      // Gates count only in order and only when the car is actually there.
      if (id !== player.gate) return;
      const gate = track.gates[player.gate]!;
      if (!player.pose || (Math.abs(player.pose.s - gate) > 25 && gate > player.passed)) return;
      player.gate++;
      if (player.gate === track.gates.length) {
        player.timeMs = this.now() - room.startAt + player.resets * LEVELS[room.level].penalty;
        room.firstFinishAt ??= this.now();
      }
    } else return client.fail("invalid", false);
    client.emit("progress", { gate: player.gate, penaltyMs: player.resets * LEVELS[room.level].penalty, timeMs: player.timeMs });
    this.maybeFinish(room);
  }

  private maybeFinish(room: Room, force = false): void {
    if (room.state !== "racing" || (!force && !room.players.every((x) => x.timeMs !== null))) return;
    const ordered = [...room.players].sort(
      (a, b) => (a.timeMs ?? Infinity) - (b.timeMs ?? Infinity) || b.gems.size - a.gems.size || b.gate - a.gate,
    );
    let place = 0;
    room.results = ordered.map((x, i) => {
      const prev = ordered[i - 1];
      // Exactly equal time and crystals share a place.
      if (!prev || prev.timeMs !== x.timeMs || prev.gems.size !== x.gems.size) place = i + 1;
      return { id: x.id, name: x.name, finished: x.timeMs !== null, timeMs: x.timeMs, penaltyMs: x.resets * LEVELS[room.level].penalty, gems: x.gems.size, place };
    });
    room.state = "results";
    this.broadcastLobby(room);
    for (const x of room.players) x.client?.emit("finished", { results: room.results });
  }

  private toLobby(room: Room, notice: string | null): void {
    room.state = "lobby";
    room.raceId = "";
    room.results = null;
    room.notice = notice;
    for (const x of room.players) x.ready = false;
    this.broadcastLobby(room);
    room.notice = null;
  }

  private broadcastLobby(room: Room): void {
    const payload: ServerMessages["lobby"] = { code: room.code, hostId: room.hostId, trackId: room.trackId, vehicle: room.vehicle, level: room.level, state: room.state, players: room.players.map(info), notice: room.notice };
    for (const x of room.players) x.client?.emit("lobby", payload);
  }

  /** Deadlines: reconnect window, loading timeout and race limits. */
  tick(): void {
    const now = this.now();
    for (const room of [...this.rooms.values()]) {
      for (const player of [...room.players]) if (player.goneAt !== null && now - player.goneAt > RECONNECT_MS) this.remove(room, player);
      if (!this.rooms.has(room.code)) continue;
      if (room.state === "loading" && now - room.loadingSince > LOAD_TIMEOUT_MS)
        this.toLobby(room, "Banan laddades inte hos alla förare i tid.");
      if (room.state === "racing" && (now - room.startAt > RACE_LIMIT_MS || (room.firstFinishAt !== null && now - room.firstFinishAt > AFTER_FIRST_MS)))
        this.maybeFinish(room, true);
    }
  }

  /** Sends every racer the latest positions of the others (15 times a second). */
  snapshots(): void {
    const serverTime = this.now();
    for (const room of this.rooms.values()) {
      if (room.state !== "racing") continue;
      for (const x of room.players) {
        const players = room.players.filter((o) => o !== x && o.pose && o.client).map((o) => ({ id: o.id, ...o.pose! }));
        if (players.length) x.client?.emit("snapshot", { serverTime, players });
      }
    }
  }

  clear(): void {
    this.rooms.clear();
  }
}
const info = (x: Player) => ({ id: x.id, name: x.name, build: x.build, ready: x.ready, connected: !!x.client });
