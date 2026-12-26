/** Family race: room setup, lobby, shared countdown, other drivers and the results board. */
import { LEVELS } from "../game/level.ts";
import * as T from "three";
import { trackById } from "../game/content.ts";
import { ERROR_TEXT, EXTRAPOLATION_MS, INTERPOLATION_MS, NAME_PATTERN, type PlayerPose, type ServerMessages } from "../game/protocol.ts";
import { formatTime, unlocks, type Build } from "../game/rules.ts";
import { raceClient, type RaceClient } from "../net/client.ts";
import { carPreview } from "../render/previews.ts";
import { closeDialog, closePanel, dialog, note, openPanel, panelTitle, trackName, type Context } from "./context.ts";
import { $, button, el, image } from "./dom.ts";
import type { GarageView } from "./garage.ts";
import { icon } from "./icons.ts";
import type { LanHooks, RunController } from "./run.ts";

type Lobby = ServerMessages["lobby"];
const grouped = (code: string) => code.slice(0, 3) + " " + code.slice(3);

const VEHICLE_NAMES = { car: "Bil", heli: "Helikopter", plane: "Plan" };
export function createLobby(ctx: Context, run: RunController, garage: GarageView, hooks: { garage(): void }) {
  let net: RaceClient | null = null;
  let me = "";
  let room: Lobby | null = null;
  let raceId: string | null = null;
  let startAt: number | null = null;
  let connection = "";
  let message = "";
  const snapshots = new Map<string, { at: number; pose: PlayerPose }[]>();
  const nameKey = "gg.race.name";
  let myName = "";
  try {
    myName = localStorage.getItem(nameKey) ?? "";
  } catch {
    myName = "";
  }
  let code = "";
  let silent = false;
  let catchUp = false;
  let progress: ServerMessages["progress"] | null = null;

  const self = () => room?.players.find((p) => p.id === me);

  /* ---------- Connection ---------- */
  function connect(type: "create" | "join" | null, payload: object = {}): void {
    disconnect(false);
    message = "";
    connection = "Ansluter…";
    silent = !type;
    catchUp = false;
    net = raceClient(
      {
        welcome: (p) => {
          me = p.playerId;
          connection = "";
          if (silent) {
            silent = false;
            open();
          }
        },
        lobby: onLobby,
        prepare: onPrepare,
        countdown: (p) => {
          if (p.raceId === raceId) startAt = p.startAt;
        },
        snapshot: (p) => {
          for (const pose of p.players) {
            let list = snapshots.get(pose.id);
            if (!list) snapshots.set(pose.id, (list = []));
            list.push({ at: p.serverTime, pose });
            if (list.length > 8) list.shift();
          }
        },
        finished: onFinished,
        progress: (p) => {
          progress = p;
          if (catchUp && ctx.screen === "race") {
            catchUp = false;
            run.resend(p.gate, p.penaltyMs);
          }
          applyProgress();
        },
        error: (p) => {
          // A leftover seat that no longer exists is not worth a message.
          if (silent && p.code === "expired") return disconnect(true);
          message = ERROR_TEXT[p.code] ?? ERROR_TEXT.invalid;
          ctx.synth.play("error");
          if (p.code === "expired") {
            const running = ctx.screen === "race";
            disconnect(false);
            message = "Platsen är borta, till exempel efter att servern startats om. Skapa ett nytt rum.";
            if (running) hooks.garage();
            return open();
          }
          if (!room || panelTitle()) render();
        },
      },
      (state) => {
        if (state === "reconnecting") {
          catchUp = true;
          connection = "Kontakten bröts. Försöker igen…";
          if (ctx.screen === "race") run.say(connection, 2);
        } else if (state === "lost") {
          if (silent) return disconnect(true);
          const running = ctx.screen === "race";
          disconnect(false);
          message = "Ingen kontakt med servern. Sololäget fungerar. Försök igen.";
          if (running) hooks.garage();
          open();
          return;
        } else connection = "";
        if (panelTitle() === "Familjerace") render();
      },
      type ? { type, payload } : null,
    );
    if (type) open();
  }

  function applyProgress(): void {
    if (!progress || ctx.screen !== "race") return;
    run.resumeAt(progress.gate, progress.penaltyMs);
    if (progress.timeMs !== null && run.active) {
      run.end();
      run.say("I mål! Väntar på de andra", 60);
    }
  }

  function disconnect(send: boolean): void {
    if (send) net?.leave();
    else net?.close();
    net = null;
    room = null;
    me = "";
    raceId = null;
    startAt = null;
    snapshots.clear();
    chip();
  }

  function leave(): void {
    disconnect(true);
    message = "";
    closePanel();
    hooks.garage();
  }

  /* ---------- Server messages ---------- */
  function onLobby(next: Lobby): void {
    const before = room?.state;
    room = next;
    if (next.notice) message = next.notice;
    chip();
    if (raceId) {
      // A driver who left must not keep a place, a ghost or a name tag.
      const here = new Set(next.players.map((x) => x.id));
      for (const id of snapshots.keys()) if (!here.has(id)) snapshots.delete(id);
      ctx.stage.setGhosts(next.players.filter((x) => x.id !== me));
      for (const label of [...$("#labels").children] as HTMLElement[]) if (!here.has(label.dataset.id!)) label.remove();
    }
    if (next.state === "lobby" && before && before !== "lobby") {
      // Back from a race or an aborted load.
      raceId = null;
      startAt = null;
      closeDialog();
      if (ctx.screen === "race") hooks.garage();
      open();
      return;
    }
    if (panelTitle() === "Familjerace") render();
  }

  function onPrepare(p: ServerMessages["prepare"]): void {
    if (p.raceId === raceId && ctx.screen === "race") return;
    raceId = p.raceId;
    net!.setRace(p.raceId);
    startAt = null;
    snapshots.clear();
    progress = null;
    const mine = p.builds.find((x) => x.id === me);
    if (!mine) return;
    closePanel();
    ctx.mixSeed = null;
    void run.start({ build: mine.build, trackId: p.trackId, mixSeed: null, level: p.level, lan: lanHooks }).then(() => {
      const others = p.builds.filter((x) => x.id !== me);
      ctx.stage.setGhosts(others);
      $("#labels").replaceChildren(...others.map((x) => el("span", { text: x.name, data: { id: x.id } })));
      applyProgress();
    });
  }

  function onFinished(p: ServerMessages["finished"]): void {
    const rows = p.results.map((r) =>
      el("tr", { class: r.id === me ? "me" : "" }, [
        el("td", { text: String(r.place) }),
        el("td", { text: r.name }),
        el("td", { text: r.finished ? formatTime(r.timeMs!) : "Ej i mål" }),
        el("td", { text: r.penaltyMs ? "+" + r.penaltyMs / 1000 + " s" : "" }),
        el("td", { html: icon("gem") }, [el("span", { text: String(r.gems) })]),
      ]),
    );
    const head = el("tr", {}, ["Plats", "Förare", "Tid", "Straff", "Kristaller"].map((t) => el("th", { text: t })));
    ctx.synth.play("finish");
    run.end();
    dialog(
      "Resultat",
      "",
      { label: "Till lobbyn", run: () => net?.send("rematch") },
      { label: "Lämna", run: leave },
      [el("table", { class: "results" }, [head, ...rows])],
    );
  }

  /* ---------- Race hooks ---------- */
  const lanHooks: LanHooks = {
    startAt: () => startAt,
    serverNow: () => net?.serverNow() ?? 0,
    loaded: () => net?.send("loaded"),
    event: (kind, id) => net?.send("event", { kind, id }),
    pose(sim) {
      const p = sim.position,
        q = sim.rotation,
        v = sim.velocity;
      net?.send("pose", { s: sim.s, position: [p.x, p.y, p.z], quaternion: [q.x, q.y, q.z, q.w], velocity: [v.x, v.y, v.z], boost: sim.boosting });
    },
    menu() {
      // No individual pause: the race keeps running behind the menu.
      ctx.input.clear();
      dialog("Meny", "Loppet fortsätter medan menyn är öppen.", { label: "Fortsätt", run: () => {} }, { label: "Lämna", run: leave }, [], () => {});
    },
    frame(dt) {
      if (!net || !room) return;
      const time = net.serverNow() - INTERPOLATION_MS;
      const ahead: number[] = [];
      for (const [id, list] of snapshots) {
        let a = list[0]!,
          b = list[list.length - 1]!;
        for (let i = 1; i < list.length; i++)
          if (list[i]!.at >= time) {
            a = list[i - 1]!;
            b = list[i]!;
            break;
          } else a = b;
        const span = b.at - a.at;
        const u = span > 0 ? (time - a.at) / span : 1;
        const position = new T.Vector3().fromArray(a.pose.position).lerp(new T.Vector3().fromArray(b.pose.position), Math.max(0, Math.min(1, u)));
        const late = Math.min(EXTRAPOLATION_MS, Math.max(0, time - b.at)) / 1000;
        position.addScaledVector(new T.Vector3().fromArray(b.pose.velocity), late);
        const quaternion = new T.Quaternion().fromArray(a.pose.quaternion).slerp(new T.Quaternion().fromArray(b.pose.quaternion), Math.max(0, Math.min(1, u))).normalize();
        ctx.stage.moveGhost(id, position, quaternion, Math.hypot(...(b.pose.velocity as [number, number, number])), b.pose.boost, dt);
        ahead.push(b.pose.s);
      }
      const s = run.sim?.s ?? 0;
      const place = 1 + ahead.filter((x) => x > s).length;
      $("#place").textContent = `Plats ${place}/${room.players.length}`;
      for (const label of $("#labels").children as HTMLCollectionOf<HTMLElement>) {
        const at = ctx.stage.ghostPoint(label.dataset.id!);
        label.hidden = !at;
        if (at) label.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
      }
    },
  };

  /* ---------- Views ---------- */
  function chip(): void {
    const c = $("#lobbychip");
    c.hidden = !room;
    if (room) c.replaceChildren(el("span", { class: "ico", html: icon("players") }), `Lobby ${grouped(room.code)} · ${room.players.length} förare`);
  }

  function ready(value: boolean): void {
    net?.send("ready", { value, build: ctx.activeBuild() });
  }

  function open(): void {
    render();
  }

  function setupView(): Node[] {
    const name = el("input", { label: "Förarnamn" });
    name.maxLength = 12;
    name.value = myName;
    name.placeholder = "Förare 1";
    name.addEventListener("input", () => (myName = name.value));
    const input = el("input", { label: "Rumskod", class: "code" });
    input.inputMode = "numeric";
    input.maxLength = 7;
    input.placeholder = "000 000";
    input.value = code;
    input.addEventListener("input", () => (code = input.value));
    const valid = () => {
      if (myName.trim() && !NAME_PATTERN.test(myName.trim())) {
        message = ERROR_TEXT.name;
        render();
        return false;
      }
      try {
        localStorage.setItem(nameKey, myName.trim());
      } catch {
        /* Keeping the name is only a convenience. */
      }
      return true;
    };
    const track = unlocks(ctx.profile).tracks.includes(ctx.trackId) ? ctx.trackId : "moln";
    const join = () => {
      const digits = code.replace(/\D/g, "");
      if (digits.length !== 6) {
        message = "Skriv rummets sex siffror.";
        return render();
      }
      if (valid()) connect("join", { code: digits, name: myName.trim(), build: ctx.activeBuild() });
    };
    input.addEventListener("keydown", (e) => e.key === "Enter" && join());
    return [
      note("Två till fyra enheter på samma nät. Öppna samma adress på alla."),
      el("label", { text: "Ditt namn" }, [name]),
      el("h3", { text: "Värd" }),
      button("Skapa rum · " + (ctx.activeBuild().vehicle === "car" ? "" : VEHICLE_NAMES[ctx.activeBuild().vehicle] + " · ") + trackName(track), () => valid() && connect("create", { name: myName.trim(), trackId: track, level: ctx.profile.level, build: ctx.activeBuild() }), { icon: "flag", class: "option accent wide" }),
      el("h3", { text: "Gäst" }),
      el("label", { text: "Rumskod" }, [input]),
      button("Gå med", join, { icon: "players", class: "option wide" }),
      el("p", { class: "status bad", text: message || connection }),
    ];
  }

  function lobbyView(r: Lobby): Node[] {
    const host = r.hostId === me;
    const mine = self();
    const rows = Array.from({ length: 4 }, (_, i) => {
      const p = r.players[i];
      if (!p) return el("li", { class: "free" }, [el("span", { text: "Ledig plats" })]);
      const status = !p.connected ? "Tappade kontakten" : p.id === r.hostId ? "Värd" : p.ready ? "✓ Redo" : "Bygger…";
      return el("li", { class: p.id === me ? "me" : "" }, [
        image(carPreview(p.build)),
        el("b", { text: p.name + (p.id === me ? " (du)" : "") }),
        el("span", { text: status, class: p.ready ? "ready" : "" }),
      ]);
    });
    const waiting = r.players.filter((p) => p.id !== r.hostId && !p.ready).map((p) => p.name);
    const blocked = r.players.length < 2 ? "Väntar på minst en förare till." : waiting.length ? "Väntar på " + waiting.join(", ") + "." : "";
    return [
      el("div", { class: "roomcode" }, [el("small", { text: "Rumskod" }), el("strong", { text: grouped(r.code) })]),
      note(`${{ car: "Bilrace", heli: "Helikopterrace", plane: "Flygrace" }[r.vehicle]} på ${trackById(r.trackId).name}, ${LEVELS[r.level].name.toLowerCase()}. ` + (r.state === "lobby" ? "Byggen låses vid start. Uppgraderingar gäller inte i familjeracet." : "Lopp pågår.")),
      el("ul", { class: "drivers" }, rows),
      el("p", { class: "status bad", text: message || connection }),
      host
        ? el("div", { class: "row wide" }, [
            button("Starta", () => {
              message = "";
              if (blocked) return void ((message = blocked), ctx.synth.play("error"), render());
              net?.send("ready", { value: true, build: ctx.activeBuild() });
              net?.send("start");
            }, { icon: "flag", class: "option accent" + (blocked ? " blocked" : "") }),
          ])
        : el("div", { class: "row wide" }, [
            button(mine?.ready ? "Inte redo" : "Redo", () => ready(!mine?.ready), { icon: "check", class: "option accent", pressed: !!mine?.ready }),
          ]),
      host && blocked ? note(blocked) : note(""),
      el("div", { class: "row wide" }, [
        button("Ändra bygget", () => closePanel(), { icon: "pencil" }),
        button("Lämna", leave, { icon: "back" }),
      ]),
    ];
  }

  function render(): void {
    openPanel("Familjerace", room ? lobbyView(room) : setupView());
  }

  // A changed build always clears the ready mark.
  garage.onBuildChange(() => {
    if (room?.state === "lobby") ready(false);
  });
  $("#lobbychip").addEventListener("click", () => open());

  // A reload within the reconnection window takes the same seat back.
  try {
    if (sessionStorage.getItem("gg.race.token")) connect(null);
  } catch {
    /* No session storage: nothing to resume. */
  }

  return {
    open,
    leave,
    get room() {
      return room;
    },
    get playerId() {
      return me;
    },
    get connected() {
      return !!net;
    },
  };
}
