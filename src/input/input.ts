/** One command state fed by every pointer and key. Brake wins; opposite directions cancel. */
export type Command = "left" | "right" | "brake" | "boost";
const KEYS: Record<string, Command> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowDown: "brake", KeyS: "brake",
  ArrowUp: "boost", KeyW: "boost", Space: "boost",
};

/** Steering -1..1 from the thumb's sideways offset: a small dead zone, full lock at 80 % of the radius. */
export function wheelSteer(offset: number, radius: number): number {
  const u = Math.abs(offset) / (radius * 0.8);
  // "|| 0" turns -0 into 0.
  return Math.sign(offset) * Math.min(1, Math.max(0, (u - 0.1) / 0.9)) || 0;
}

export function createInput(buttons: HTMLElement[], enabled: () => boolean, wheel?: HTMLElement) {
  const sources = new Map<Command, Set<string>>();
  const has = (c: Command) => (sources.get(c)?.size ?? 0) > 0;
  const paint = () => buttons.forEach((b) => b.classList.toggle("on", has(b.dataset.key as Command)));
  const set = (c: Command, source: string, down: boolean) => {
    let s = sources.get(c);
    if (!s) sources.set(c, (s = new Set()));
    if (down) s.add(source);
    else s.delete(source);
    paint();
  };
  // Each thumb has a pad (steering, brake and boost) that is larger than its buttons. A finger
  // that went down there picks the nearest button and may slide between them.
  const held = new Set<number>();
  for (const pad of new Set(buttons.map((b) => b.parentElement!))) {
    const own = buttons.filter((b) => b.parentElement === pad);
    const release = (id: number) => {
      held.delete(id);
      for (const b of own) set(b.dataset.key as Command, "p" + id, false);
    };
    const pick = (e: PointerEvent) => {
      const distance = (b: HTMLElement) => {
        const r = b.getBoundingClientRect();
        return Math.abs(e.clientX - (r.left + r.width / 2));
      };
      const nearest = own.reduce((a, b) => (distance(b) < distance(a) ? b : a));
      for (const b of own) set(b.dataset.key as Command, "p" + e.pointerId, b === nearest);
    };
    pad.addEventListener("pointerdown", (e) => {
      if (!enabled()) return;
      e.preventDefault();
      held.add(e.pointerId);
      pad.setPointerCapture(e.pointerId);
      pick(e);
    });
    pad.addEventListener("pointermove", (e) => {
      if (held.has(e.pointerId)) pick(e);
    });
    // Release wherever the finger ends up, also if capture is lost.
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      pad.addEventListener(type, (e) => {
        // Moving capture from a button to its pad also reports a loss, on the button.
        if (type !== "lostpointercapture" || e.target === pad) release(e.pointerId);
      });
    pad.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  // The steering wheel: how far the thumb is to the side of its centre decides how hard.
  let turning: number | null = null;
  let turn = 0;
  const setTurn = (value: number) => {
    turn = value;
    wheel?.style.setProperty("--turn", value.toFixed(3));
    wheel?.setAttribute("aria-valuenow", String(Math.round(value * 100)));
    wheel?.classList.toggle("held", turning !== null);
  };
  const straighten = () => {
    turning = null;
    setTurn(0);
  };
  if (wheel) {
    const pad = wheel.parentElement!;
    const steer = (e: PointerEvent) => {
      const r = wheel.getBoundingClientRect();
      // offsetWidth, not the rotated outline, so that the sensitivity is the same at every angle.
      setTurn(wheelSteer(e.clientX - (r.left + r.width / 2), wheel.offsetWidth / 2));
    };
    pad.addEventListener("pointerdown", (e) => {
      if (!enabled() || turning !== null) return;
      e.preventDefault();
      turning = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      steer(e);
    });
    pad.addEventListener("pointermove", (e) => {
      if (e.pointerId === turning) steer(e);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      pad.addEventListener(type, (e) => {
        if (e.pointerId === turning) straighten();
      });
    pad.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  window.addEventListener("keyup", (e) => {
    const c = KEYS[e.code];
    if (c) set(c, e.code, false);
  });
  return {
    keydown(e: KeyboardEvent): boolean {
      const c = KEYS[e.code];
      if (!c || !enabled()) return false;
      e.preventDefault();
      set(c, e.code, true);
      return true;
    },
    clear() {
      straighten();
      held.clear();
      sources.clear();
      paint();
    },
    read() {
      const brake = has("brake");
      return { steer: turning !== null ? turn : Number(has("right")) - Number(has("left")), brake, boost: has("boost") && !brake };
    },
  };
}
