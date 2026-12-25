/** WebSocket client for the family race: sequencing, clock sync and 10 s reconnection. */
import { PROTOCOL, RECONNECT_MS, type ServerMessages } from "../game/protocol.ts";

type Handlers = { [K in keyof ServerMessages]?: (payload: ServerMessages[K]) => void };
const TOKEN_KEY = "gg.race.token";

export interface RaceClient {
  send(type: string, payload?: object): void;
  close(): void;
  leave(): void;
  setRace(id: string | null): void;
  /** Server time estimate from three ping rounds. */
  serverNow(): number;
}

export function raceClient(handlers: Handlers, status: (state: "open" | "reconnecting" | "lost") => void, first: { type: string; payload: object } | null): RaceClient {
  let socket: WebSocket;
  let seq = 0;
  let raceId: string | null = null;
  let offset = 0;
  let bestRtt = Infinity;
  let closed = false;
  let lostAt: number | null = null;
  let retry = 0;
  let pending = first;
  const token = () => {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  };
  const store = (value: string | null) => {
    try {
      if (value) sessionStorage.setItem(TOKEN_KEY, value);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* Without session storage a reload simply cannot resume. */
    }
  };
  let memoryToken: string | null = null;

  const raw = (type: string, payload: object) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ v: PROTOCOL, type, seq: ++seq, payload, ...(raceId ? { raceId } : {}) }));
  };
  const open = () => {
    socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
    socket.onopen = () => {
      seq = 0;
      lostAt = null;
      status("open");
      bestRtt = Infinity;
      for (let i = 0; i < 3; i++) setTimeout(() => raw("ping", { clientTime: performance.now() }), i * 120);
      const resume = memoryToken ?? token();
      if (pending) raw(pending.type, pending.payload);
      else if (resume) raw("resume", { token: resume });
      pending = null;
    };
    socket.onmessage = (event) => {
      let m: { type: keyof ServerMessages; payload: never };
      try {
        m = JSON.parse(event.data as string);
      } catch {
        return;
      }
      if (m.type === "pong") {
        const p = m.payload as ServerMessages["pong"];
        const rtt = performance.now() - p.clientTime;
        if (rtt < bestRtt) {
          bestRtt = rtt;
          offset = p.serverTime - (p.clientTime + rtt / 2);
        }
      }
      if (m.type === "welcome") {
        const p = m.payload as ServerMessages["welcome"];
        store((memoryToken = p.token));
      }
      handlers[m.type]?.(m.payload);
    };
    socket.onclose = () => {
      if (closed) return;
      lostAt ??= Date.now();
      // Without a seat there is nothing to resume.
      if (!memoryToken || Date.now() - lostAt > RECONNECT_MS) {
        closed = true;
        store(null);
        status("lost");
        return;
      }
      status("reconnecting");
      retry = window.setTimeout(open, 700);
    };
  };
  open();
  const close = () => {
    closed = true;
    clearTimeout(retry);
    socket.close();
  };
  return {
    send: (type, payload = {}) => raw(type, payload),
    close,
    leave() {
      raw("leave", {});
      store((memoryToken = null));
      close();
    },
    setRace: (id) => (raceId = id),
    serverNow: () => performance.now() + offset,
  };
}
