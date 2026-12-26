/** Shared services and the handful of values every screen needs. */
import type { Synth } from "../audio/synth.ts";
import { TRACKS } from "../game/content.ts";
import type { Profile, profileStore } from "../game/profile.ts";
import type { Build } from "../game/rules.ts";
import type { createInput } from "../input/input.ts";
import type { Stage } from "../render/stage.ts";
import { $, el } from "./dom.ts";

export type Screen = "garage" | "race";
export interface Context {
  stage: Stage;
  synth: Synth;
  input: ReturnType<typeof createInput>;
  store: ReturnType<typeof profileStore>;
  profile: Profile;
  screen: Screen;
  trackId: string;
  mixSeed: number | null;
  reduced(): boolean;
  activeBuild(): Build;
  /** Change the profile (read, modify, write) and refresh the cached copy. */
  update(change: (p: Profile) => void): void;
}
export const trackName = (id: string) => TRACKS.find((t) => t.id === id)?.name ?? "";

/* ---------- Side panel and modal dialog with focus handling ---------- */
let opener: HTMLElement | null = null;
let onPanelClose: (() => void) | null = null;

export function openPanel(title: string, body: Node[], close: (() => void) | null = null): void {
  const panel = $("#panel");
  if (panel.hidden) opener = document.activeElement as HTMLElement | null;
  onPanelClose = close;
  $("#paneltitle").textContent = title;
  const holder = $("#panelbody");
  const scroll = panel.dataset.title === title ? holder.scrollTop : 0;
  holder.replaceChildren(...body);
  const fresh = panel.hidden || panel.dataset.title !== title;
  panel.dataset.title = title;
  panel.hidden = false;
  // Only now does the browser accept it; a hidden panel keeps where the previous one was.
  holder.scrollTop = scroll;
  document.body.classList.add("paneled");
  if (fresh) $("#panelclose").focus({ preventScroll: true });
}
export function closePanel(): void {
  const panel = $("#panel");
  if (panel.hidden) return;
  panel.hidden = true;
  delete panel.dataset.title;
  document.body.classList.remove("paneled");
  const done = onPanelClose;
  onPanelClose = null;
  done?.();
  if (opener?.isConnected) opener.focus({ preventScroll: true });
}
export const panelTitle = () => ($("#panel").hidden ? null : ($("#panel").dataset.title ?? null));

export interface DialogButton { label: string; run(): void }
let escape: (() => void) | null = null;
export function dialog(title: string, text: string, primary: DialogButton, secondary?: DialogButton, detail: Node[] = [], onEscape?: () => void): void {
  $("#modal").hidden = false;
  $("#heading").textContent = title;
  $("#desc").textContent = text;
  $("#desc").hidden = !text;
  $("#detail").replaceChildren(...detail);
  const ok = $("#ok"),
    back = $("#back");
  ok.textContent = primary.label;
  back.hidden = !secondary;
  back.textContent = secondary?.label ?? "";
  ok.onclick = () => {
    closeDialog();
    primary.run();
  };
  back.onclick = () => {
    closeDialog();
    secondary?.run();
  };
  escape = onEscape ?? null;
  ok.focus({ preventScroll: true });
}
export function closeDialog(): void {
  $("#modal").hidden = true;
  (document.activeElement as HTMLElement | null)?.blur();
}
export const dialogOpen = () => !$("#modal").hidden;
export function dialogEscape(): void {
  const run = escape;
  if (!run) return;
  closeDialog();
  run();
}
/** Keeps keyboard focus inside the open dialog. */
export function trapFocus(e: KeyboardEvent): void {
  if (e.key !== "Tab" || $("#modal").hidden) return;
  const items = [...$("#modal").querySelectorAll<HTMLElement>("button")].filter((b) => !b.hidden);
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = (at + (e.shiftKey ? -1 : 1) + items.length) % items.length;
  e.preventDefault();
  items[next]?.focus();
}
export const note = (text: string) => el("p", { class: "note", text });
