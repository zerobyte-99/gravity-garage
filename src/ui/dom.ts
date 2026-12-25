/** Small DOM helpers. All dynamic text goes through textContent. */
import { icon } from "./icons.ts";

export const $ = <E extends HTMLElement = HTMLElement>(q: string): E => document.querySelector<E>(q)!;
export const all = (q: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(q)];

type Props = {
  class?: string; text?: string; html?: string; label?: string; pressed?: boolean; disabled?: boolean;
  data?: Record<string, string>; onClick?: (e: MouseEvent) => void;
};
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, children: (Node | null | false)[] = []): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.class) node.className = props.class;
  if (props.html) node.innerHTML = props.html;
  if (props.text !== undefined) node.textContent = props.text;
  if (props.label) node.setAttribute("aria-label", props.label);
  if (props.pressed !== undefined) node.setAttribute("aria-pressed", String(props.pressed));
  if (props.disabled) node.setAttribute("aria-disabled", "true");
  if (props.data) Object.assign(node.dataset, props.data);
  if (props.onClick) node.addEventListener("click", props.onClick as EventListener);
  if (node instanceof HTMLButtonElement) node.type = "button";
  for (const child of children) if (child) node.append(child);
  return node;
}
export const button = (label: string, onClick: () => void, opts: { class?: string; icon?: string; label?: string; pressed?: boolean } = {}) =>
  el("button", { class: opts.class ?? "option", label: opts.label, pressed: opts.pressed, onClick }, [
    opts.icon ? el("span", { class: "ico", html: icon(opts.icon) }) : null,
    label ? el("span", { text: label }) : null,
  ]);
export const image = (src: string, alt = "") => {
  const i = el("img");
  i.src = src;
  i.alt = alt;
  return i;
};
