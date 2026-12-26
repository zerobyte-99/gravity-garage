/** Wires services, screens, global keys and the single animation loop. */
import { createSynth } from "../audio/synth.ts";
import { profileStore, PROFILE_KEY, type Store } from "../game/profile.ts";
import { defaultBuild, unlocks } from "../game/rules.ts";
import { createInput } from "../input/input.ts";
import { initPhysics } from "../physics/sim.ts";
import { createStage, VIEWS, type View } from "../render/stage.ts";
import { closeDialog, closePanel, dialog, dialogEscape, dialogOpen, note, openPanel, panelTitle, trapFocus, type Context } from "./context.ts";
import { $, all, button, el } from "./dom.ts";
import { createGarage } from "./garage.ts";
import { icon } from "./icons.ts";
import { createLobby } from "./lobby.ts";
import { createRun } from "./run.ts";

export async function startApp(canvas: HTMLCanvasElement): Promise<void> {
  all("[data-icon]").forEach((e) => (e.outerHTML = icon(e.dataset.icon!)));
  let storage: Store | null = null;
  try {
    storage = window.localStorage;
    storage.getItem(PROFILE_KEY);
  } catch {
    storage = null;
  }
  const store = profileStore(storage);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = createStage(canvas);
  const synth = createSynth();
  let running: ReturnType<typeof createRun> | null = null;
  const input = createInput(all(".ctrl"), () => running?.active ?? false, $("#wheel"));

  const ctx: Context = {
    stage, synth, input, store,
    profile: store.read(),
    screen: "garage",
    trackId: "moln",
    mixSeed: null,
    reduced: () => ctx.profile.reducedMotion || motion.matches,
    activeBuild: () => ctx.profile.slots[ctx.profile.active] ?? defaultBuild(),
    update(change) {
      ctx.profile = store.update(change);
      memoryWarning();
    },
  };
  let warned = false;
  function memoryWarning(): void {
    if (!store.memoryOnly || warned) return;
    warned = true;
    const toast = $("#toast");
    toast.textContent = "Webbläsaren sparar inte. Allt gäller bara den här fliken.";
    toast.hidden = false;
    setTimeout(() => (toast.hidden = true), 8000);
  }

  const toGarage = () => {
    run.leave();
    closeDialog();
    if (!unlocks(ctx.profile).tracks.includes(ctx.trackId)) ctx.trackId = "moln";
    garage.setSky();
    garage.refresh();
    $("#labels").replaceChildren();
  };
  const run = createRun(ctx, { garage: toGarage, rebuild: toGarage });
  running = run;
  const garage = createGarage(ctx, {
    start: () => {
      if (lobby.room) return lobby.open();
      void run.start({ build: ctx.activeBuild(), trackId: ctx.trackId, mixSeed: ctx.mixSeed });
    },
    family: () => lobby.open(),
  });
  const lobby = createLobby(ctx, run, garage, { garage: toGarage });

  /* ---------- Sound ---------- */
  const soundButton = () => {
    const on = synth.enabled;
    $("#audio").innerHTML = icon(on ? "sound" : "mute");
    $("#audio").setAttribute("aria-label", on ? "Stäng av ljud" : "Sätt på ljud");
    $("#audio").setAttribute("aria-pressed", String(on));
  };
  $("#audio").addEventListener("click", () => {
    try {
      synth.setEnabled(!synth.enabled);
      ctx.update((p) => (p.sound = synth.enabled));
      synth.play("select");
    } catch {
      $("#toast").textContent = "Ljud saknas i webbläsaren";
      $("#toast").hidden = false;
    }
    soundButton();
  });
  // A saved choice needs one gesture before the browser lets sound start.
  if (ctx.profile.sound) {
    const wake = () => {
      if (ctx.profile.sound && !synth.enabled) {
        synth.setEnabled(true);
        soundButton();
      }
    };
    addEventListener("pointerdown", wake, { once: true, capture: true });
    addEventListener("keydown", wake, { once: true, capture: true });
  }
  soundButton();

  /* ---------- Help and settings ---------- */
  function help(): void {
    const reduced = ctx.profile.reducedMotion;
    openPanel("Så spelar du", [
      note("Byt delar med korten längst ner. Dra bilen för att titta runt. Tryck på Provkör."),
      note("Bilen gasar själv. Styr med pilarna eller A och D. Håll mellanslag för boost. Bromsa med S eller pil ned. På pekskärm styr du med ratten: dra tummen åt sidan, längre ger skarpare sväng. Håll Boost eller Broms till höger. Kameraknappen byter vy (C på tangentbord)."),
      note("Samla kristaller, undvik lådorna och hoppa över ravinerna. Gröna pilar på vägen ger extra fart. R börjar om, F ställer bilen på banan och Escape pausar."),
      note("Planet är snabbast. Det svänger mjukt och kan inte stanna. Under Banval väljer du Lätt, Normal eller Svår. Tryck på kristallerna för verkstaden: utmaningar ger kristaller och kristaller köper uppgraderingar."),
      note("Helikoptern väljer du under byggets namn. Den flyger framåt själv: styr i sidled, höj och sänk med W och S eller dra ratten uppåt och nedåt. Flyg genom ringarna och undvik ballongerna. Broms med Skift."),
      el("div", { class: "row wide" }, [
        button("Lugnare rörelser: " + (reduced ? "på" : "av"), () => {
          ctx.update((p) => (p.reducedMotion = !reduced));
          document.body.classList.toggle("calm", ctx.reduced());
          help();
        }, { pressed: reduced, class: "option wide" }),
      ]),
      el("div", { class: "row wide" }, [
        button("Rensa rekordlistan", () => {
          dialog("Rensa rekord?", "Tiderna tas bort. Delar och kristaller finns kvar.", {
            label: "Rensa",
            run: () => {
              ctx.update((p) => {
                p.best = {};
                p.last = {};
                p.prototypeMs = null;
              });
              garage.refresh();
            },
          }, { label: "Avbryt", run: () => {} });
        }, { icon: "retry", class: "option wide" }),
      ]),
    ]);
  }
  $("#help").addEventListener("click", help);
  $("#panelclose").addEventListener("click", closePanel);
  // Browsers only send "click" for the first finger, and the other thumb may be holding boost.
  const press = (selector: string, action: () => void) => {
    const button = $(selector);
    // Should a browser send "click" for that finger too, it must not count twice.
    let handled = -1000;
    button.addEventListener("click", () => {
      if (performance.now() - handled > 400) action();
    });
    button.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch" || e.isPrimary) return;
      if (document.elementFromPoint(e.clientX, e.clientY)?.closest("button") !== button) return;
      handled = performance.now();
      action();
    });
  };
  press("#pause", () => run.pause());
  press("#retry", () => run.restart());
  press("#recover", () => run.recover());
  // Camera view, remembered between visits when storage is allowed.
  const VIEW_NAMES: Record<View, string> = { chase: "Bakom bilen", high: "Högt uppifrån", driver: "Förarvy" };
  let view: View = "chase";
  try {
    view = VIEWS.find((v) => v === localStorage.getItem("gg.view")) ?? "chase";
  } catch {
    /* storage denied */
  }
  stage.setView(view);
  const nextView = () => {
    view = VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]!;
    stage.setView(view);
    try {
      localStorage.setItem("gg.view", view);
    } catch {
      /* storage denied */
    }
    if (run.state === "running") run.say(VIEW_NAMES[view], 1);
  };
  press("#camera", nextView);
  // No long-press menu or pinch zoom (Safari) in the middle of a race.
  $("#race").addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("gesturestart", (e) => ctx.screen === "race" && e.preventDefault());

  /* ---------- Global input ---------- */
  addEventListener("keydown", (e) => {
    trapFocus(e);
    if (dialogOpen()) {
      if (e.code === "Escape" && !e.repeat) dialogEscape();
      return;
    }
    const typing = e.target instanceof HTMLInputElement;
    if (ctx.screen === "race") {
      if (input.keydown(e)) return;
      if (e.code === "Escape") run.pause();
      else if (e.code === "KeyR" && !e.repeat) run.restart();
      else if (e.code === "KeyF" && !e.repeat) run.recover();
      else if (e.code === "KeyC" && !e.repeat) nextView();
      return;
    }
    if (e.code === "Escape") {
      garage.escape();
      return;
    }
    if (typing || panelTitle()) return;
    if ((e.code === "ArrowLeft" || e.code === "ArrowRight") && !(e.target as HTMLElement).closest("button, #choose")) {
      stage.nudge(e.code === "ArrowLeft" ? -1 : 1);
    } else if (e.code === "Enter" && document.activeElement === document.body) $("#start").click();
  });

  let drag: { id: number; x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (ctx.screen !== "garage" || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    stage.stopSpin();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag?.id !== e.pointerId) return;
    stage.drag(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    canvas.addEventListener(type, (e) => {
      if (drag?.id === e.pointerId) drag = null;
    });

  addEventListener("blur", () => {
    drag = null;
    run.background();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) run.background();
  });
  addEventListener("resize", () => stage.resize());
  // The chooser and the rotate hint sit just above the footer, whatever its height.
  const measure = () => {
    const top = $("#tools").getBoundingClientRect().top;
    if (top > 0) document.documentElement.style.setProperty("--footer", `${Math.round(innerHeight - top)}px`);
  };
  const footer = new ResizeObserver(measure);
  footer.observe($("#garage footer"));
  footer.observe(document.body);
  addEventListener("storage", (e) => {
    if (e.key !== PROFILE_KEY) return;
    ctx.profile = store.read();
    if (ctx.screen === "garage") garage.refresh();
  });

  document.body.classList.toggle("calm", ctx.reduced());
  await initPhysics();
  garage.setSky();
  garage.refresh();
  await document.fonts.ready;

  /* ---------- One loop ---------- */
  let last = performance.now();
  let time = 0;
  let slowFor = 0;
  let idleSkip = 0;
  const frames: number[] = [];
  function frame(now: number): void {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000;
    const dt = Math.min(0.25, Math.max(0, raw));
    last = now;
    if (document.hidden) return;
    time += dt;
    if (ctx.screen === "race") {
      run.frame(dt, time);
      frames.push(raw * 1000);
      if (frames.length > 3600) frames.shift();
      // Several slow seconds in a row: render fewer pixels.
      slowFor = raw > 1 / 29 && raw < 1 ? slowFor + raw : 0;
      if (slowFor > 3 && stage.quality > 0.55) {
        stage.setQuality(stage.quality * 0.8);
        slowFor = 0;
      }
    } else {
      // A still garage does not need the full frame rate.
      idleSkip = drag ? 0 : (idleSkip + 1) % 2;
      if (idleSkip) {
        last = now - raw * 1000;
        time -= dt;
        return;
      }
    }
    if (ctx.screen === "garage") {
      const panel = $("#panel");
      if (panel.hidden) stage.setInset(0, 0);
      else {
        const box = panel.getBoundingClientRect();
        const side = box.width < innerWidth * 0.7;
        stage.setInset(side ? innerWidth - box.left : 0, side ? 0 : innerHeight - box.top);
      }
    }
    stage.render(now, dt, !!drag, ctx.reduced());
    garage.frame();
  }
  requestAnimationFrame(frame);

  // Read-only state for automated tests and performance reports.
  (window as unknown as { gg: unknown }).gg = {
    telemetry() {
      const s = run.sim;
      return {
        screen: ctx.screen,
        input: input.read(),
        view,
        run: run.state,
        track: s?.track.id ?? ctx.trackId,
        s: s?.s ?? 0,
        lateral: s?.lateral ?? 0,
        height: s?.position.y ?? 0,
        speed: s?.speed ?? 0,
        fuel: s?.fuel ?? 1,
        gems: s?.gems.size ?? 0,
        crates: s ? [...s.crates] : [],
        heading: s ? Math.atan2(-2 * (s.rotation.x * s.rotation.z + s.rotation.w * s.rotation.y), 1 - 2 * (s.rotation.x ** 2 + s.rotation.y ** 2)) : 0,
        grounded: s?.grounded ?? 0,
        nextGate: s?.nextGate ?? 0,
        clean: s?.clean.size ?? 0,
        resets: s?.resets ?? 0,
        timeMs: run.timeMs(),
        steps: s?.steps ?? 0,
        build: ctx.activeBuild(),
        memory: stage.memory(),
        audioNodes: synth.activeNodes(),
        quality: stage.quality,
        frameMs: [...frames],
        renderer: (() => {
          const gl = stage.renderer.getContext();
          const info = gl.getExtension("WEBGL_debug_renderer_info");
          return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "okänd";
        })(),
      };
    },
  };
}
