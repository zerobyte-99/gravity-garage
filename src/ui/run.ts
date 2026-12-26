/** One attempt on a course: countdown, fixed 60 Hz steps, effects, pause and results. */
import * as T from "three";
import { TRACKS, trackById, type Track } from "../game/content.ts";
import { mixTrack } from "../game/mix.ts";
import { awardRun, type Reward } from "../game/profile.ts";
import { missionText, PARTS_NAMES, formatDelta, formatTime, medalFor, partsOf, type Build } from "../game/rules.ts";
import { DT, RunSim, initPhysics, type SimEvent } from "../physics/sim.ts";
import { HeliSim } from "../physics/heli.ts";
import { PlaneSim } from "../physics/plane.ts";
import { LEVELS, levelTrack, type Level } from "../game/level.ts";
import { closeDialog, closePanel, dialog, dialogOpen, type Context } from "./context.ts";
import { $, el } from "./dom.ts";
import { icon } from "./icons.ts";

export interface LanHooks {
  startAt(): number | null;
  serverNow(): number;
  loaded(): void;
  event(kind: "gate" | "gem" | "reset", id: number): void;
  pose(sim: RunSim | HeliSim): void;
  menu(): void;
  frame(dt: number): void;
}
type State = "idle" | "countdown" | "running" | "paused" | "done";
const MEDALS = { gold: "Guld", silver: "Silver", bronze: "Brons" };
const GAP_MESSAGE = "Ren landning!";

export function createRun(ctx: Context, hooks: { garage(): void; rebuild(): void }) {
  let sim: RunSim | HeliSim | null = null;
  let track: Track | null = null;
  let build: Build | null = null;
  let level: Level = "normal";
  const penalty = () => LEVELS[level].penalty;
  let lan: LanHooks | null = null;
  let state: State = "idle";
  let countdown = 0;
  let resuming = false;
  let shown = 0;
  let accumulator = 0;
  let activeMs = 0;
  let clock = 0;
  let messageTime = 0;
  let runId = "";
  let sentLoaded = false;
  let poseTimer = 0;
  let slip = 0;
  const position = new T.Vector3(),
    quaternion = new T.Quaternion(),
    previous = new T.Quaternion();

  const say = (text: string, seconds = 1.1) => {
    $("#message").textContent = text;
    messageTime = seconds;
  };
  const elapsed = () => Math.round(Math.max(activeMs, (sim?.steps ?? 0) * DT * 1000)) + (sim?.penaltyMs ?? 0);

  async function start(options: { build: Build; trackId: string; mixSeed: number | null; level?: Level; lan?: LanHooks }): Promise<void> {
    await initPhysics();
    stop();
    build = structuredClone(options.build);
    lan = options.lan ?? null;
    level = options.level ?? ctx.profile.level;
    // Upgrades count alone; in a family race everyone drives the parts as they are.
    build.tune = lan ? [0, 0, 0] : [...ctx.profile.upgrades[build.vehicle]];
    const base = trackById(options.trackId);
    track = levelTrack(options.mixSeed && !lan ? mixTrack(base, options.mixSeed) : base, level);
    closePanel();
    closeDialog();
    ctx.screen = "race";
    ctx.input.clear();
    ctx.stage.enterRace(track, build, level);
    const air = build.vehicle !== "car";
    sim = build.vehicle === "plane" ? new PlaneSim(track, build, level) : air ? new HeliSim(track, build, level) : new RunSim(track, build, undefined, level);
    ctx.input.setAir(air);
    $("#race").classList.toggle("air", air);
    $("#garage").hidden = $("#shade").hidden = true;
    $("#race").hidden = false;
    $("#retry").hidden = !!lan;
    $("#place").hidden = !lan;
    $("#pause").innerHTML = icon(lan ? "menu" : "pause");
    $("#pause").setAttribute("aria-label", lan ? "Meny" : "Pausa");
    $("#count").textContent = "0";
    accumulator = activeMs = clock = 0;
    runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    state = "countdown";
    countdown = 3;
    resuming = false;
    shown = 0;
    sentLoaded = false;
    $("#brief").textContent = options.mixSeed && !lan ? `Mix ${options.mixSeed}` : lan ? "" : air ? "Flyg genom ringarna. Upp och ned: W och S, eller dra ratten." : `Uppdrag: ${missionText(track)}`;
    if (track.winds?.length) $("#brief").textContent += " Se upp för sidvinden.";
    say("", 0);
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** The attempt is over for this driver: nothing moves or sounds any more. */
  function end(): void {
    if (!sim) return;
    state = "done";
    ctx.input.clear();
    ctx.synth.drive(null);
    $("#brief").textContent = "";
    say("", 0);
  }

  /** After a reload in a family race: continue from the last gate the server accepted. */
  function resumeAt(gate: number, penaltyMs: number): void {
    if (!sim || !track || gate <= sim.nextGate || gate > track.gates.length) return;
    sim.place(track.gates[gate - 1]!, 0);
    sim.nextGate = gate;
    sim.penaltyMs = penaltyMs;
    sim.resets = penaltyMs / penalty();
    previous.set(sim.rotation.x, sim.rotation.y, sim.rotation.z, sim.rotation.w);
  }

  /** After a network break: send the server whatever it missed, newest pose first. */
  function resend(gate: number, penaltyMs: number): void {
    if (!sim || !lan) return;
    for (let n = penaltyMs / penalty(); n < sim.resets; n++) lan.event("reset", n + 1);
    lan.pose(sim);
    for (const id of sim.gems) lan.event("gem", id);
    for (let id = gate; id < sim.nextGate; id++) lan.event("gate", id);
  }

  function stop(): void {
    sim?.dispose();
    sim = null;
    state = "idle";
    ctx.input.clear();
    ctx.synth.drive(null);
  }

  function leave(): void {
    stop();
    $("#race").hidden = true;
    $("#garage").hidden = $("#shade").hidden = false;
    ctx.screen = "garage";
    ctx.stage.enterGarage();
  }

  function pause(): void {
    if (lan) return lan.menu();
    if (state !== "running" && state !== "countdown") return;
    const wasCountdown = state === "countdown" && !resuming;
    state = "paused";
    ctx.input.clear();
    ctx.synth.drive(null);
    const resume = () => {
      // A short countdown so nobody is thrown straight back into traffic.
      state = "countdown";
      countdown = wasCountdown ? 3 : 1.8;
      resuming = !wasCountdown;
      shown = 0;
    };
    dialog(
      "Paus",
      build && build.vehicle !== "car"
        ? "Styr med A och D, höj och sänk med W och S. Boost med mellanslag, broms med Skift. På mobil: dra ratten åt sidan och upp eller ned."
        : "Styr med pilarna eller A och D. Boost med mellanslag. Broms med S. På mobil används knapparna.",
      { label: "Fortsätt", run: resume },
      { label: "Till garaget", run: () => hooks.garage() },
      [
        el("button", { class: "back", text: "Börja om", onClick: () => (closeDialog(), restart()) }),
      ],
      resume,
    );
  }

  function restart(): void {
    if (!build || !track || lan) return;
    void start({ build, trackId: track.id, mixSeed: ctx.mixSeed });
  }

  function handle(e: SimEvent): void {
    const s = sim!;
    const at = position.set(s.position.x, s.position.y, s.position.z);
    if (e.type === "gem") {
      ctx.synth.play("gem");
      ctx.stage.course!.setGem(e.index, false);
      $("#count").textContent = String(s.gems.size);
      lan?.event("gem", e.index);
    } else if (e.type === "pad") {
      ctx.synth.play("go");
      say("Fartplatta!", 0.7);
    } else if (e.type === "crate") {
      ctx.synth.play("crash");
      ctx.stage.course!.setCrate(e.index, false);
      ctx.stage.effects.crash(at, s.speed, false);
      ctx.stage.jolt(0.09);
      say(build!.vehicle !== "car" ? "Pang! En ballong" : "Krasch!", 0.7);
    } else if (e.type === "hard") {
      ctx.stage.jolt(0.09);
      if (e.cause === "body") {
        ctx.synth.play("crash");
        ctx.stage.effects.crash(at, s.speed, true);
      }
      if (e.absorbed) say("Stötbågen tog smällen", 1.2);
      else if (e.cause === "body") say("Hård smäll!", 0.8);
    } else if (e.type === "detach") {
      ctx.stage.car!.setDamage(s.wingLost, s.coverLost);
      ctx.stage.effects.crash(at, s.speed, true);
      say(e.part === "wing" ? "Vingen lossnade" : "Raketkåpan lossnade", 1.5);
    } else if (e.type === "reset") {
      ctx.stage.car!.setDamage(false, false);
      ctx.stage.effects.clear();
      ctx.synth.play("error");
      say((e.reason === "ring" ? "Missade ringen! +" : "Tillbaka på banan +") + penalty() / 1000 + " s", 1.4);
      previous.set(s.rotation.x, s.rotation.y, s.rotation.z, s.rotation.w);
      lan?.pose(s);
      lan?.event("reset", s.resets);
    } else if (e.type === "takeoff") {
      if (e.magnet > 0) say("Magnetfältet fångar", 0.8);
    } else if (e.type === "land") {
      ctx.synth.play("land");
      ctx.stage.bump(0.23);
    } else if (e.type === "clean") {
      say(GAP_MESSAGE, 1);
    } else if (e.type === "secret") {
      ctx.synth.play("secret");
      ctx.stage.course!.setGear(false);
      say("Hemligt kugghjul!", 1.6);
    } else if (e.type === "rail") {
      ctx.stage.effects.spark(at.setY(at.y - 0.3), s.speed);
    } else if (e.type === "empty") {
      ctx.synth.play("empty");
      say("Tom tank", 0.8);
    } else if (e.type === "gate") {
      if (lan) {
        lan.pose(s);
        lan.event("gate", e.index);
      }
    } else if (e.type === "finish") finish();
  }

  function finish(): void {
    const s = sim!;
    state = "done";
    ctx.synth.drive(null);
    ctx.input.clear();
    if (lan) {
      say("I mål! Väntar på de andra", 60);
      return;
    }
    const timeMs = elapsed();
    let reward: Reward | null = null;
    const mix = ctx.mixSeed !== null;
    if (!mix)
      ctx.update((p) => {
        reward = awardRun(p, {
          runId, trackId: track!.id, build: build!, timeMs, penaltyMs: s.penaltyMs, gems: s.gems.size,
          clean: s.clean.size, secret: s.secretFound, railTouched: s.railTouched, boostUsed: s.boostUsed, endedAt: Date.now(), level,
        });
      });
    say("I mål!", 1.2);
    const record = (reward as Reward | null)?.record ?? false;
    ctx.synth.play(record ? "record" : "finish");
    // The flag and the time come first, rewards after.
    const id = runId;
    setTimeout(() => {
      if (runId === id && state === "done") result(timeMs, reward, mix);
    }, 700);
  }

  function result(timeMs: number, reward: Reward | null, mix: boolean): void {
    const s = sim!;
    const air = build!.vehicle !== "car";
    const medal = medalFor(timeMs, track!, build!.vehicle, level);
    const rows: (Node | null)[] = [el("p", { class: "time", text: formatTime(timeMs) })];
    if (reward) {
      const before = reward.previousBestMs;
      rows.push(el("p", { class: "delta", text: before === null ? "Första tiden här" : `Mot tidigare bästa ${formatTime(before)}: ${formatDelta(timeMs - before)}` }));
      if (reward.previousLastMs !== null) rows.push(el("p", { class: "delta", text: `Förra försöket: ${formatDelta(timeMs - reward.previousLastMs)}` }));
    }
    const fact = (name: string, text: string) => el("div", { class: "fact", html: icon(name) }, [el("span", { text })]);
    rows.push(
      el("div", { class: "facts-grid" }, [
        fact("medal", medal ? MEDALS[medal] + "medalj" : "I mål utan medalj"),
        fact("gem", `${s.gems.size} av ${track!.gems.length} kristaller`),
        fact("check", air ? `${s.nextGate} av ${track!.gates.length} ringar` : `${s.clean.size} av ${track!.gaps.length} rena landningar`),
        fact("flag", s.penaltyMs ? `Straff ${formatTime(s.penaltyMs)}` : "Inget straff"),
      ]),
    );
    if (reward) {
      const news: string[] = [];
      if (reward.missionDone) news.push("Uppdrag klart!");
      if (reward.secretNew) news.push("Du hittade kugghjulet!");
      for (const x of reward.unlocked.extras) news.push(`Ny del: ${PARTS_NAMES[x]}. Montera den under Mitt bygge.`);
      for (const t of reward.unlocked.tracks) news.push(`Ny bana: ${trackById(t).name}!`);
      if (reward.unlocked.items.length) news.push(`Nytt att bygga med: ${reward.unlocked.items.join(", ")}.`);
      for (const c of reward.challenges) news.push(`Utmaning klar: ${c.name}! +${c.reward} kristaller i verkstaden.`);
      for (const text of news) rows.push(el("div", { class: "unlock", html: icon("cup") }, [el("span", { text })]));
    } else if (mix) rows.push(el("p", { class: "delta", text: "Mix räknas inte för rekord eller belöningar." }));
    const next = reward?.unlocked.tracks[0];
    if (next) {
      const i = TRACKS.findIndex((t) => t.id === next);
      rows.push(el("button", { class: "back", text: "Till " + TRACKS[i]!.name, onClick: () => {
        closeDialog();
        ctx.trackId = next;
        hooks.garage();
      } }));
    }
    dialog(
      reward?.record && reward.previousBestMs !== null ? "Nytt rekord!" : "I mål!",
      "",
      { label: "Kör igen", run: restart },
      { label: "Bygg om", run: () => hooks.rebuild() },
      rows.filter((r): r is Node => !!r),
    );
  }

  function tickCountdown(dt: number): void {
    if (lan) {
      const at = lan.startAt();
      if (at === null) {
        say("Väntar på alla förare…", 0.2);
        return;
      }
      countdown = (at - lan.serverNow()) / 1000;
    } else countdown -= dt;
    const digit = Math.ceil(countdown - 0.001);
    if (digit > 0 && digit <= 3 && digit !== shown) {
      shown = digit;
      ctx.synth.play("count");
      say(String(digit), 1);
    }
    if (countdown <= 0) {
      state = "running";
      // A LAN race started late by a slow frame still counts from the shared signal.
      accumulator = 0;
      activeMs += lan ? Math.max(0, -countdown * 1000) : 0;
      ctx.synth.play("go");
      setTimeout(() => ($("#brief").textContent = ""), 1500);
      say("KÖR!", 0.6);
    }
  }

  function frame(dt: number, time: number): void {
    if (!sim) return;
    lan?.frame(dt);
    if (state === "countdown") tickCountdown(dt);
    if (state === "running") {
      activeMs += dt * 1000;
      accumulator += dt;
      let steps = 0;
      const input = ctx.input.read();
      while (accumulator >= DT && steps < 6 && state === "running") {
        accumulator -= DT;
        steps++;
        previous.set(sim.rotation.x, sim.rotation.y, sim.rotation.z, sim.rotation.w);
        for (const e of sim.step(input)) handle(e);
        if (!sim) return;
      }
      if (accumulator > DT) accumulator = 0;
      if (lan && state === "running") {
        poseTimer += dt;
        if (poseTimer >= 1 / 15) {
          poseTimer = 0;
          lan.pose(sim);
        }
      }
    }
    if (messageTime > 0 && state !== "paused") {
      messageTime -= dt;
      if (messageTime <= 0) $("#message").textContent = "";
    }
    if (state !== "paused") clock += dt;

    const alpha = state === "running" ? Math.min(1, accumulator / DT) : 1;
    const a = sim.prevPosition,
      b = sim.position;
    position.set(a.x + (b.x - a.x) * alpha, a.y + (b.y - a.y) * alpha, a.z + (b.z - a.z) * alpha);
    quaternion.set(sim.rotation.x, sim.rotation.y, sim.rotation.z, sim.rotation.w);
    if (state === "running") quaternion.slerpQuaternions(previous, quaternion.clone(), alpha);
    const nose = new T.Vector3(0, 0, -1).applyQuaternion(quaternion);
    slip = Math.abs(nose.z * sim.velocity.x - nose.x * sim.velocity.z);
    ctx.stage.raceFrame(
      {
        position, quaternion, s: -position.z, lateral: sim.lateral, speed: state === "done" ? 0 : sim.speed,
        boost: sim.boosting && state === "running", grounded: sim.grounded > 0, steer: sim.steerAngle,
        wheelSpin: sim.wheelSpin, wheelDrop: sim.wheelDrop, clock: sim.steps * DT, ring: sim.nextGate,
      },
      dt, clock, ctx.reduced(),
    );
    if (ctx.mixSeed !== null && !lan) ctx.stage.daylight(Math.min(1, Math.max(0, sim.s / track!.length)));
    if (state === "running" && partsOf(build!).wheel)
      ctx.synth.drive({ speed: sim.speed, boost: sim.boosting, slip, electric: build!.engine === "ev", weather: track!.weather, grounded: sim.grounded > 0, air: build!.vehicle === "heli", plane: build!.vehicle === "plane" });
    $("#speed").textContent = String(Math.round(sim.speed * 3.6));
    $("#clock").textContent = formatTime(state === "countdown" && !resuming ? 0 : elapsed());
    $("#progress i").style.width = Math.max(0, Math.min(100, (100 * sim.s) / track!.length)) + "%";
    $("#fuel i").style.width = sim.fuel * 100 + "%";
    $("#fuel").classList.toggle("low", sim.fuel < 0.1);
    if (lan && !sentLoaded) {
      sentLoaded = true;
      lan.loaded();
    }
  }

  return {
    start,
    end,
    resumeAt,
    resend,
    frame,
    pause,
    restart,
    leave,
    recover() {
      if (state === "running") {
        sim!.reset("manual");
        handle({ type: "reset", reason: "manual", from: { s: 0, x: 0, y: 0, v: 0 } });
      }
    },
    /** Hidden tab or lost focus: solo freezes, nothing stays pressed. */
    background() {
      ctx.input.clear();
      if (!lan && (state === "running" || state === "countdown") && !dialogOpen()) pause();
    },
    get active() {
      return state === "countdown" || state === "running";
    },
    get state() {
      return state;
    },
    get sim() {
      return sim;
    },
    timeMs: elapsed,
    say,
  };
}
export type RunController = ReturnType<typeof createRun>;
