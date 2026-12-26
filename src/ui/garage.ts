/** Garage screen: parts, paint, builds, mounting and the choice of course. */
import { PARTS, STYLE, TRACKS, trackById, worldOf, type Look } from "../game/content.ts";
import { newSeed } from "../game/mix.ts";
import { LEVELS, LEVEL_IDS } from "../game/level.ts";
import { CHALLENGES, UPGRADE_COST, UPGRADE_NAMES, balance, statOf } from "../game/challenges.ts";
import {
  EXTRA_HINTS, GROUPS, OPTIONS, PAINTS, PAINT_NAMES, 
  boostSeconds, defaultBuild, formatTime, massOf, meters, partsOf, unlocks, type Build, type ExtraId, type Group,
 lockText, medalTimes, MAX_TUNE, missionText, isOpen, unlockHint, groupsOf, heliPartsOf, recordKey, type Vehicle,
} from "../game/rules.ts";
import { planeFlight } from "../physics/plane.ts";
import { carPreview, extraPreview, partPreview } from "../render/previews.ts";
import { closePanel, dialog, note, openPanel, panelTitle, trackName, type Context } from "./context.ts";
import { $, all, button, el, image } from "./dom.ts";
import { icon } from "./icons.ts";

const GROUP_NAMES: Record<Group, string> = { chassis: "Chassi", wheels: "Hjul", engine: "Motor", booster: "Raket", wing: "Vinge", heliBody: "Kropp", heliRotor: "Rotor", planeBody: "Kropp", planeWing: "Vingar" };
const HINTS: Record<string, string> = {
  sprint: "Lätt och snabb", titan: "Tål en smäll till", pil: "Smal och kvick", terrain: "Bra överallt",
  monster: "Bäst på snö", slick: "Rullar lättast", v6: "Jämn kraft", v8: "Högst toppfart", ev: "Snabbast start",
  twin: "Två munstycken", giant: "Kort och kraftig", triple: "Längst boost", sport: "Bra balans",
  maxi: "Mer marktryck", none: "Sparar vikt", haj: "Vass och lätt", pansar: "Tung stridsvagn", spik: "Isens mästare",
  turbin: "Snabb och greppig", w12: "Monsterfart", fusion: "Lätt och stark", quad: "Fyra lågor", plasma: "Lång och jämn",
  dubbel: "Max marktryck", fenor: "Strömlinjad",
  kolibri: "Kvick och lätt", humla: "Smidig men lugn", drake: "Snabbast", ufo: "Smidigast", duo: "Klassisk",
  kvartett: "Stiger snabbt", tandem: "Stiger snabbast", ring: "Fartrotor",
};
const number = (n: number, decimals = 1) => n.toFixed(decimals).replace(".", ",");

export function createGarage(ctx: Context, hooks: { start(): void; family(): void }) {
  let choosing: number | null = null;
  const undo: Build[] = [];
  let mounting = false;
  let picked: string | null = null;

  /* ---------- Saving ---------- */
  function change(patch: Partial<Build>, cue: "mount" | "select" = "mount"): void {
    const previous = ctx.activeBuild();
    undo.push(structuredClone(previous));
    if (undo.length > 40) undo.shift();
    ctx.update((p) => (p.slots[p.active] = { ...(p.slots[p.active] ?? previous), ...patch }));
    ctx.synth.play(cue);
    ctx.stage.setCar(ctx.activeBuild());
    ctx.stage.bump();
    refresh();
    onBuildChange?.();
  }
  let onBuildChange: (() => void) | null = null;

  function undoLast(): void {
    const previous = undo.pop();
    if (!previous) return;
    ctx.update((p) => (p.slots[p.active] = previous));
    ctx.synth.play("select");
    ctx.stage.setCar(previous);
    ctx.stage.bump();
    refresh();
    onBuildChange?.();
    if (mounting) renderMount();
  }

  /* ---------- Main view ---------- */
  function refresh(): void {
    const build = ctx.activeBuild();
    ctx.stage.setCar(build);
    const values = meters(build);
    const stats = $("#stats");
    if (!stats.children.length) {
      for (const [i, name] of ["Fart", "Grepp", "Boost"].entries()) {
        stats.append(
          el("div", { class: "stat" }, [
            el("div", { html: icon(["speed", "grip", "bolt"][i]!) + name + "<b></b>" }),
            el("span", { class: "track", html: "<i></i>" }),
          ]),
        );
      }
    }
    const air = build.vehicle !== "car";
    all("#stats .stat").forEach((s, i) => {
      if (i === 1) s.querySelector("div")!.childNodes[1]!.textContent = air ? "Styrning" : "Grepp";
      s.querySelector("b")!.textContent = values[i] + "/10";
      s.querySelector<HTMLElement>(".track i")!.style.width = values[i]! * 10 + "%";
    });
    const words = build.name.trim().split(/\s+/);
    const last = words.length > 1 ? words.pop()! : "";
    const title = $("#buildname");
    title.replaceChildren(words.join(" ").toUpperCase() + (last ? " " : ""), el("i", { text: last.toUpperCase() }));
    title.classList.toggle("long", build.name.length > 8);
    all("#paint button").forEach((b, i) => {
      b.setAttribute("aria-pressed", String(i === build.paint));
      const locked = !isOpen(ctx.profile, STYLE.paints[i]!.unlock);
      b.classList.toggle("locked", locked);
      b.setAttribute("aria-label", PAINT_NAMES[i]! + (locked ? " (låst)" : ""));
    });
    $("#paintbtn").style.setProperty("--c", PAINTS[build.paint]!);
    all("#vehicle button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vehicle === build.vehicle)));
    all(".part").forEach((card, i) => {
      const group = groupsOf(build)[i];
      (card as HTMLButtonElement).hidden = !group;
      if (!group) return;
      const id = build[group];
      const off = group === "wing" && id === "none";
      const img = card.querySelector("img")!;
      img.src = partPreview(group, id, build.paint);
      img.style.opacity = off ? "0.3" : "1";
      card.querySelector("span")!.textContent = off ? "Utan vinge" : GROUP_NAMES[group];
      const name = OPTIONS[group].find((p) => p.id === id)!.name;
      card.title = name;
      card.setAttribute("aria-label", `${GROUP_NAMES[group]}: ${name}. Byt del.`);
    });
    $("#total").textContent = String(balance(ctx.profile));
    $("#routename").textContent = trackName(ctx.trackId) + (ctx.profile.level === "normal" ? "" : " · " + LEVELS[ctx.profile.level].name) + (ctx.mixSeed ? " · Mix " + ctx.mixSeed : "");
    $("#start").firstChild!.textContent = air ? "Flyg " : "Provkör ";
    if (choosing !== null) showChooser(choosing);
  }

  const kmh = (b: Build) => Math.round(partsOf(b).engine.maxMs * 3.6);
  const gripOn = (b: Build) => {
    const track = trackById(ctx.trackId);
    const w = partsOf(b).wheel;
    return track.weather === "snow" ? w.snow : track.weather === "rain" ? w.grip * 0.83 : w.grip;
  };
  const surface = () => ({ clear: "torr väg", snow: "snö", rain: "våt väg" })[trackById(ctx.trackId).weather];
  const heliFacts = (b: Build) => {
    const h = heliPartsOf(b);
    return `${massOf(b)} kg · fart ${Math.round((29 + h.body.speed + h.rotor.speed) * 3.6)} km/h · stiger ${h.rotor.climb} m/s · boost ${number(boostSeconds(b))} s`;
  };
  const planeFacts = (b: Build) => {
    const f = planeFlight({ ...b, tune: ctx.profile.upgrades.plane });
    return `${massOf(b)} kg · fart ${Math.round(f.cruise * 3.6)} km/h · stiger ${number(f.climb)} m/s · boost ${number(boostSeconds(b))} s`;
  };
  const facts = (b: Build) => b.vehicle === "heli" ? heliFacts(b) : b.vehicle === "plane" ? planeFacts(b) :
    `${massOf(b)} kg · motor ${kmh(b)} km/h · boost ${number(boostSeconds(b))} s · grepp ${number(gripOn(b), 2)} på ${surface()}`;

  function showChooser(i: number | null): void {
    const panel = $("#choose");
    choosing = i;
    panel.hidden = i === null;
    all(".part").forEach((b, j) => {
      b.classList.toggle("sel", i === j);
      b.setAttribute("aria-expanded", String(i === j));
    });
    if (i === null) return;
    const build = ctx.activeBuild();
    const group = groupsOf(build)[i]!;
    const options = el("div", { class: "options" });
    for (const part of OPTIONS[group]) {
      const next = { ...build, [group]: part.id };
      const delta = massOf(next) - massOf(build);
      const chosen = build[group] === part.id;
      const locked = !chosen && !isOpen(ctx.profile, part.unlock) ? unlockHint(part.unlock!) : null;
      const b = el("button", { class: (chosen ? "sel" : "") + (locked ? " locked" : ""), pressed: chosen, data: { id: part.id } }, [
        el("span", { text: part.name }),
        el("small", { text: HINTS[part.id] ?? "" }),
        locked
          ? el("small", { class: "delta", html: icon("lock") }, [el("span", { text: locked })])
          : el("small", { class: "delta", text: chosen ? "Monterad" : `${delta > 0 ? "+" : delta < 0 ? "−" : "±"}${Math.abs(delta)} kg` }),
      ]);
      b.addEventListener("click", () => {
        if (locked) {
          ctx.synth.play("error");
          return void (line.textContent = "Låst: " + locked);
        }
        showChooser(null);
        if (!chosen) change({ [group]: part.id });
        all(".part")[i]!.focus({ preventScroll: true });
      });
      // Preview the numbers before choosing.
      for (const type of ["pointerenter", "focus"]) b.addEventListener(type, () => (line.textContent = facts(next)));
      options.append(b);
    }
    const line = el("p", { class: "facts", text: facts(build) });
    panel.replaceChildren(options, line);
  }

  /* ---------- Builds ---------- */
  function openBuilds(): void {
    showChooser(null);
    const p = ctx.profile;
    const rows = ([0, 1, 2] as const).map((slot) => {
      const b = p.slots[slot];
      const active = p.active === slot;
      const actions = el("div", { class: "row" });
      if (b && !active)
        actions.append(button("Välj", () => {
          ctx.update((q) => (q.active = slot));
          undo.length = 0;
          ctx.synth.play("select");
          refresh();
          onBuildChange?.();
          openBuilds();
        }, { icon: "check" }));
      if (!active)
        actions.append(button(b ? "Kopiera hit" : "Spara hit", () => {
          const copy = () => {
            ctx.update((q) => (q.slots[slot] = { ...structuredClone(ctx.activeBuild()), name: q.slots[slot]?.name ?? `Bygge ${slot + 1}` }));
            ctx.synth.play("mount");
            openBuilds();
          };
          if (b) dialog("Skriva över?", `${b.name} ersätts med ${ctx.activeBuild().name}.`, { label: "Skriv över", run: copy }, { label: "Avbryt", run: () => {} });
          else copy();
        }, { icon: "builds" }));
      if (b)
        actions.append(button("Återställ", () => {
          dialog("Återställa?", `${b.name} blir startbilen igen.`, {
            label: "Återställ",
            run: () => {
              ctx.update((q) => (q.slots[slot] = defaultBuild(slot === 0 ? "Volt 07" : b.name)));
              refresh();
              onBuildChange?.();
              openBuilds();
            },
          }, { label: "Avbryt", run: () => {} });
        }, { icon: "retry" }));
      return el("section", { class: "slot" + (active ? " active" : "") }, [
        b ? image(carPreview(b)) : el("div", { class: "empty", html: icon("builds") }),
        el("h3", { text: b ? b.name : `Plats ${slot + 1}` }),
        el("p", { text: active ? "Vald" : b ? `${massOf(b)} kg` : "Tom" }),
        actions,
      ]);
    });
    openPanel("Mitt bygge", [
      el("div", { class: "row wide" }, [
        button("Montera och dekorera", () => openMount(), { icon: "mount", class: "option accent" }),
        button("Byt namn", () => rename(), { icon: "pencil" }),
      ]),
      ...rows,
    ]);
  }

  function rename(): void {
    const input = el("input", { label: "Byggets namn" });
    input.maxLength = 18;
    input.value = ctx.activeBuild().name;
    dialog("Byt namn", "Högst 18 tecken.", {
      label: "Spara",
      run: () => {
        const name = input.value.trim();
        if (name) change({ name }, "select");
        openBuilds();
      },
    }, { label: "Avbryt", run: () => {} }, [input]);
    input.focus();
  }

  /* ---------- Mounting ---------- */
  const unlockedExtras = () => unlocks(ctx.profile).extras;
  const targetsFor = (item: string) => (item === "booster" ? ["low", "high"] : ["front", "rear"]);
  const TARGET_NAMES: Record<string, string> = { low: "Låg", high: "Hög", front: "Fram", rear: "Bak" };
  const REASONS: Record<string, string> = { booster: "Raketen sitter bara i bakfästet", extra: "Tillbehör sitter fram eller bak" };

  function drop(item: string, target: string): void {
    if (!targetsFor(item).includes(target)) {
      ctx.synth.play("error");
      status(REASONS[item === "booster" ? "booster" : "extra"]!, true);
      return;
    }
    if (item === "booster") change({ mount: target as "low" | "high" });
    else change({ extra: { id: item as ExtraId, end: target as "front" | "rear" } });
    picked = null;
    renderMount();
    status("Monterat");
  }
  function status(text: string, bad = false): void {
    const line = $("#panel .status");
    if (!line) return;
    line.textContent = (bad ? "✕ " : "✓ ") + text;
    line.classList.toggle("bad", bad);
  }

  function partButton(item: string, label: string, src: string | null, locked: string | null): HTMLElement {
    const b = el("button", { class: "item" + (picked === item ? " sel" : ""), pressed: picked === item, disabled: !!locked, data: { item } }, [
      src ? image(src) : null,
      el("span", { text: label }),
      locked ? el("small", { html: icon("lock") }, [el("span", { text: locked })]) : null,
    ]);
    b.addEventListener("click", () => {
      if (locked) {
        ctx.synth.play("error");
        return status(locked, true);
      }
      picked = picked === item ? null : item;
      ctx.synth.play("select");
      renderMount();
      $("#panel .targets").scrollIntoView({ block: "nearest" });
    });
    // Drag from the list straight onto a ring.
    b.addEventListener("pointerdown", (e) => {
      if (locked) return;
      const start = { x: e.clientX, y: e.clientY };
      const move = (m: PointerEvent) => {
        if (Math.hypot(m.clientX - start.x, m.clientY - start.y) > 12) document.body.classList.add("dragging");
      };
      const up = (u: PointerEvent) => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        if (!document.body.classList.contains("dragging")) return;
        document.body.classList.remove("dragging");
        if (u.type === "pointercancel") return;
        const ring = document.elementFromPoint(u.clientX, u.clientY)?.closest<HTMLElement>(".ring");
        if (ring) drop(item, ring.dataset.target!);
        else {
          ctx.synth.play("error");
          status("Släpp på en ring", true);
        }
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    });
    return b;
  }

  function renderMount(): void {
    const build = ctx.activeBuild();
    const extras = unlockedExtras();
    const where = picked ? targetsFor(picked) : [];
    const car = build.vehicle === "car";
    openPanel("Montera", [
      ...(car ? [
      el("p", { class: "facts", text: `Vikt ${massOf(build)} kg · raket ${TARGET_NAMES[build.mount]!.toLowerCase()} · ${build.extra ? partsOf(build).extra!.name + " " + TARGET_NAMES[build.extra.end]!.toLowerCase() : "tomt fäste"}` }),
      el("p", { class: "status", text: picked ? "Tryck på en ring på bilen eller en knapp här" : "Välj en del" }),
      el("div", { class: "items" }, [
        partButton("booster", "Raketpaket", partPreview("booster", build.booster, build.paint), null),
        ...PARTS.extras.map((x) => partButton(x.id, x.name, extraPreview(x.id), extras.includes(x.id as ExtraId) ? null : EXTRA_HINTS[x.id as ExtraId])),
      ]),
      el("div", { class: "row wide targets" }, where.map((t) => button(TARGET_NAMES[t]!, () => drop(picked!, t), { class: "option accent", label: "Montera " + TARGET_NAMES[t]!.toLowerCase() }))),
      el("div", { class: "row wide" }, [
        button("Tomt fäste", () => {
          if (build.extra) change({ extra: null });
          picked = null;
          renderMount();
        }, { icon: "close" }),
        button("Ångra", undoLast, { icon: "undo" }),
      ]),
      ] : [el("p", { class: "status", text: (build.vehicle === "plane" ? "Planet" : "Helikoptern") + " har dekal, takprydnad och underljus." })]),
      ...looks("Dekal", STYLE.decals, "decal"),
      ...(car ? looks("Fälgfärg", STYLE.rims, "rim") : []),
      ...looks("Takprydnad", STYLE.toppers, "topper"),
      ...looks("Underljus", STYLE.glows, "glow"),
    ], () => {
      mounting = false;
      picked = null;
      $("#mountlayer").hidden = true;
      document.body.classList.remove("mounting");
    });
  }

  /** One row of choices for a look; locked ones say how to open them. */
  function looks(title: string, list: Look[], key: "decal" | "rim" | "topper" | "glow"): HTMLElement[] {
    const build = ctx.activeBuild();
    return [
      el("h3", { text: title }),
      el("div", { class: "row wrap" }, list.map((x) => {
        const open = build[key] === x.id || isOpen(ctx.profile, x.unlock);
        const b = button(x.name, () => {
          if (!open) {
            ctx.synth.play("error");
            return status("Låst: " + unlockHint(x.unlock!), true);
          }
          change({ [key]: x.id });
          renderMount();
        }, { pressed: build[key] === x.id, ...(open ? {} : { icon: "lock" }) });
        if (x.id.startsWith("#")) b.style.borderColor = x.id;
        return b;
      })),
    ];
  }

  function openMount(): void {
    mounting = true;
    picked = null;
    document.body.classList.add("mounting");
    const layer = $("#mountlayer");
    layer.replaceChildren(
      ...(["low", "high", "front", "rear"] as const).map((t) =>
        el("button", { class: "ring", data: { target: t }, label: "Fäste " + TARGET_NAMES[t]!.toLowerCase(), onClick: () => {
          if (!picked) return status("Välj en del först", true);
          drop(picked, t);
        } }, [el("b"), el("span", { text: TARGET_NAMES[t]! })]),
      ),
    );
    layer.hidden = false;
    renderMount();
  }

  /** Rings follow the real 3D mount points every frame, pushed apart so each can be hit. */
  function frame(): void {
    if (!mounting) return;
    const rings = all("#mountlayer .ring").map((ring) => {
      const target = ring.dataset.target as "low" | "high" | "front" | "rear";
      const at = ctx.activeBuild().vehicle === "car" ? ctx.stage.mountPoint(target) : null;
      ring.hidden = !at;
      return { ring, target, x: at?.x ?? 0, y: at?.y ?? 0, shown: !!at };
    });
    const shown = rings.filter((r) => r.shown);
    for (let pass = 0; pass < 6; pass++)
      for (let i = 0; i < shown.length; i++)
        for (let j = i + 1; j < shown.length; j++) {
          const a = shown[i]!,
            b = shown[j]!;
          let dx = b.x - a.x,
            dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d >= 62) continue;
          // The two rocket heights separate vertically: high up, low down.
          if (a.target === "low" && b.target === "high") (dx = 0), (dy = -1);
          else if (d < 1) (dx = 1), (dy = 0);
          else (dx /= d), (dy /= d);
          const push = (62 - d) / 2;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
    // Keep every ring on screen and clear of the header buttons.
    const top = $("#garage header").getBoundingClientRect().bottom + 30;
    const low = shown.find((r) => r.target === "low"),
      high = shown.find((r) => r.target === "high");
    if (low && high) low.y = Math.max(low.y, Math.max(top, high.y) + 60);
    for (const { ring, target, x, y: raw, shown: visible } of rings) {
      if (!visible) continue;
      const y = Math.max(top, raw);
      ring.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      const state = picked ? (targetsFor(picked).includes(target) ? "ok" : "no") : "";
      if (ring.dataset.state !== state) {
        ring.dataset.state = state;
        ring.querySelector("b")!.innerHTML = state === "ok" ? icon("check") : state === "no" ? icon("close") : "";
      }
    }
  }

  /* ---------- Course choice ---------- */
  function openTracks(): void {
    showChooser(null);
    const open = unlocks(ctx.profile).tracks;
    const level = ctx.profile.level;
    const cards = TRACKS.map((t, i) => {
      const unlocked = open.includes(t.id);
      const air = ctx.activeBuild().vehicle !== "car";
      const best = ctx.profile.best[recordKey(t.id, ctx.activeBuild().vehicle, level)]?.[0];
      const chosen = ctx.trackId === t.id;
      const times = medalTimes(t, ctx.activeBuild().vehicle, level);
      const b = el("button", { class: "course" + (chosen ? " sel" : ""), pressed: chosen, disabled: !unlocked, data: { track: t.id } }, [
        el("span", { class: "art" }),
        el("b", { text: t.name }),
        el("small", { text: `${t.length} m · ${({ clear: "klart", snow: "snö", rain: "regn" })[t.weather]}` }),
        unlocked
          ? el("small", { text: best ? "Rekord " + formatTime(best.timeMs) : "Inget rekord än" })
          : el("small", { class: "lock", html: icon("lock") }, [el("span", { text: lockText(ctx.profile, t) })]),
        el("small", { text: `Guld ${times[0]} s · silver ${times[1]} s · brons ${times[2]} s` }),
        el("small", { text: air ? "Flyg genom alla ringar" : (ctx.profile.missions.includes(t.mission) ? "✓ " : "Uppdrag: ") + missionText(t) }),
        air ? null : el("small", { text: ctx.profile.secrets.includes(t.id) ? "✓ Kugghjulet hittat" : "Ett gömt kugghjul väntar" }),
      ]);
      b.querySelector<HTMLElement>(".art")!.style.backgroundImage = `url(${worldOf(t).art})`;
      b.addEventListener("click", () => {
        if (!unlocked) return ctx.synth.play("error");
        ctx.trackId = t.id;
        ctx.mixSeed = null;
        ctx.synth.play("select");
        setSky();
        refresh();
        openTracks();
      });
      return b;
    });
    const canMix = ctx.profile.finished.includes(ctx.trackId);
    openPanel("Välj bana", [
      el("div", { class: "row wide levels", label: "Svårighetsgrad" }, LEVEL_IDS.map((id) =>
        button(LEVELS[id].name, () => {
          ctx.update((p) => (p.level = id));
          ctx.synth.play("select");
          refresh();
          openTracks();
        }, { pressed: level === id }),
      )),
      note(LEVELS[level].text + " Varje nivå har egna rekord."),
      ...cards,
      el("div", { class: "row wide" }, [
        button("Standard", () => {
          ctx.mixSeed = null;
          refresh();
          openTracks();
        }, { icon: "flag", pressed: ctx.mixSeed === null }),
        button(ctx.mixSeed ? "Ny mix" : "Mix", () => {
          if (!canMix) return ctx.synth.play("error");
          ctx.mixSeed = newSeed(Math.random());
          ctx.synth.play("select");
          refresh();
          openTracks();
        }, { icon: canMix ? "swap" : "lock", pressed: ctx.mixSeed !== null }),
      ]),
      note(ctx.mixSeed ? `Mix ${ctx.mixSeed}: nya platser för lådor och kristaller. Inga rekord eller belöningar.` : canMix ? "Standard räknas för rekord och belöningar." : "Mix öppnas när du gått i mål här."),
      button("Familjerace", () => hooks.family(), { icon: "players", class: "option accent wide" }),
    ]);
  }

  /* ---------- Workshop: upgrades and challenges ---------- */
  function openWorkshop(): void {
    showChooser(null);
    const vehicle = ctx.activeBuild().vehicle;
    const tune = ctx.profile.upgrades[vehicle];
    const funds = balance(ctx.profile);
    const upgrades = UPGRADE_NAMES[vehicle].map((name, i) => {
      const at = tune[i]!;
      const cost = UPGRADE_COST[at];
      const b = button(cost === undefined ? "Max" : `Köp · ${cost}`, () => {
        if (cost === undefined || balance(ctx.profile) < cost) {
          ctx.synth.play("error");
          return status(cost === undefined ? "Redan max." : `Det fattas ${cost - balance(ctx.profile)} kristaller.`, true);
        }
        ctx.update((p) => (p.upgrades[vehicle][i] = at + 1));
        ctx.synth.play("mount");
        refresh();
        openWorkshop();
      }, { class: "option" + (cost !== undefined && funds >= cost ? " accent" : ""), label: `${name}, nivå ${at} av ${MAX_TUNE}` });
      return el("div", { class: "upgrade" }, [el("span", { text: name }), el("span", { class: "pips", text: "●".repeat(at) + "○".repeat(MAX_TUNE - at) }), b]);
    });
    const challenges = CHALLENGES.map((c) => {
      const done = ctx.profile.claimed.includes(c.id);
      const have = Math.min(c.n, statOf(ctx.profile, c.stat));
      return el("div", { class: "challenge" + (done ? " done" : "") }, [
        el("b", { text: (done ? "✓ " : "") + c.name }),
        el("small", { text: c.text }),
        el("small", { text: done ? `Klar · +${c.reward} kristaller` : `${have}/${c.n} · ger ${c.reward} kristaller` }),
      ]);
    });
    openPanel("Verkstaden", [
      el("p", { class: "facts", text: `${funds} kristaller att handla för` }),
      el("p", { class: "status" }),
      el("h3", { text: "Uppgradera " + ({ car: "bilen", heli: "helikoptern", plane: "planet" })[vehicle] }),
      ...upgrades,
      note("Byt fordon för att uppgradera de andra. Uppgraderingar gäller inte i familjeracet."),
      el("h3", { text: `Utmaningar ${ctx.profile.claimed.length}/${CHALLENGES.length}` }),
      ...challenges,
    ]);
  }

  function setSky(): void {
    $("#sky").style.backgroundImage = `url(${worldOf(trackById(ctx.trackId)).art})`;
  }

  /* ---------- Wiring ---------- */
  PAINTS.forEach((color, i) => {
    const b = el("button", { label: PAINT_NAMES[i]!, html: "<i></i>", onClick: () => {
      showChooser(null);
      const unlock = STYLE.paints[i]!.unlock;
      if (!isOpen(ctx.profile, unlock)) {
        ctx.synth.play("error");
        return dialog(`${PAINT_NAMES[i]} är låst`, unlockHint(unlock!), { label: "Okej", run: () => {} });
      }
      if (ctx.activeBuild().paint !== i) change({ paint: i }, "select");
    } });
    b.style.setProperty("--c", color);
    $("#paint").append(b);
  });
  GROUPS.forEach((_, i) => {
    const e = el("button", { class: "part", html: icon("swap") + '<img alt=""><span></span>', onClick: () => {
      showChooser(choosing === i ? null : i);
      ctx.synth.play("select");
    } });
    $("#tools").append(e);
  });
  // Small screens show the colours on request.
  const palette = (open: boolean) => {
    document.body.classList.toggle("palette", open);
    $("#paintbtn").setAttribute("aria-expanded", String(open));
  };
  $("#paintbtn").addEventListener("click", () => {
    showChooser(null);
    palette(!document.body.classList.contains("palette"));
    ctx.synth.play("select");
  });
  $("#paint").addEventListener("click", () => palette(false));
  addEventListener("pointerdown", (e) => {
    if (!(e.target as HTMLElement).closest("#paint, #paintbtn")) palette(false);
  });
  addEventListener("keydown", (e) => {
    if (e.code === "Escape") palette(false);
  });
  all("#vehicle button").forEach((b) =>
    b.addEventListener("click", () => {
      showChooser(null);
      const vehicle = b.dataset.vehicle as Vehicle;
      if (ctx.activeBuild().vehicle !== vehicle) change({ vehicle }, "mount");
    }),
  );
  $("#builds").addEventListener("click", () => openBuilds());
  $("#wallet").addEventListener("click", () => openWorkshop());
  $("#route").addEventListener("click", () => openTracks());
  $("#family").addEventListener("click", () => hooks.family());
  $("#start").addEventListener("click", () => hooks.start());
  addEventListener("pointerdown", (e) => {
    const target = e.target as HTMLElement;
    if (choosing !== null && !target.closest("#choose, .part, #paint")) showChooser(null);
  });

  return {
    refresh,
    setSky,
    frame,
    close() {
      showChooser(null);
      closePanel();
    },
    escape(): boolean {
      if (choosing !== null) {
        const i = choosing;
        showChooser(null);
        all(".part")[i]!.focus({ preventScroll: true });
        return true;
      }
      if (panelTitle()) {
        closePanel();
        return true;
      }
      return false;
    },
    onBuildChange(run: () => void) {
      onBuildChange = run;
    },
    get mounting() {
      return mounting;
    },
  };
}
export type GarageView = ReturnType<typeof createGarage>;
