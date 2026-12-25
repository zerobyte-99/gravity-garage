/** One command state fed by every pointer and key. Brake wins; opposite directions cancel. */
export type Command = "left" | "right" | "brake" | "boost";
const KEYS: Record<string, Command> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowDown: "brake", KeyS: "brake",
  ArrowUp: "boost", KeyW: "boost", Space: "boost",
};

export function createInput(buttons: HTMLElement[], enabled: () => boolean) {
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
  for (const button of buttons) {
    const command = button.dataset.key as Command;
    button.addEventListener("pointerdown", (e) => {
      if (!enabled()) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      set(command, "p" + e.pointerId, true);
    });
    // Release wherever the finger ends up, also if capture is lost.
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      button.addEventListener(type, (e) => set(command, "p" + e.pointerId, false));
    button.addEventListener("contextmenu", (e) => e.preventDefault());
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
      sources.clear();
      paint();
    },
    read() {
      const brake = has("brake");
      return { steer: Number(has("right")) - Number(has("left")), brake, boost: has("boost") && !brake };
    },
  };
}
