import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { Rooms } from "./rooms.ts";
import { MAX_BYTES, POSE_HZ } from "../src/game/protocol.ts";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};
/** Family race over WebSocket on the same port as the game. */
function attachRooms(server, rooms) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_BYTES });
  server.on("upgrade", (req, socket, head) => {
    let sameOrigin = false;
    try {
      sameOrigin = new URL(req.headers.origin).host === req.headers.host;
    } catch {
      sameOrigin = false;
    }
    if (req.url !== "/ws" || !sameOrigin) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const client = rooms.connect((text) => {
        // A slow receiver drops frames instead of queueing old positions.
        if (ws.readyState === ws.OPEN && (ws.bufferedAmount < 64 * 1024 || !text.includes('"snapshot"'))) ws.send(text);
      });
      ws.alive = true;
      ws.on("pong", () => (ws.alive = true));
      ws.on("message", (data) => client.receive(data.toString()));
      ws.on("close", () => client.close());
      ws.on("error", () => ws.terminate());
    });
  });
  let beat = 0;
  const timer = setInterval(() => {
    rooms.tick();
    rooms.snapshots();
    if (++beat % (POSE_HZ * 3) === 0)
      for (const ws of wss.clients) {
        if (!ws.alive) ws.terminate();
        else {
          ws.alive = false;
          ws.ping();
        }
      }
  }, 1000 / POSE_HZ);
  timer.unref();
  server.on("close", () => {
    clearInterval(timer);
    for (const ws of wss.clients) ws.terminate();
    rooms.clear();
  });
}
export function makeServer(rooms = new Rooms()) {
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-cache");
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    try {
      const path = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      if (path === "/healthz") {
        await readFile(resolve(root, "index.html"));
        res
          .writeHead(200, { "Content-Type": "application/json" })
          .end('{"ok":true}');
        return;
      }
      const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
      const type = types[extname(file)];
      if (
        !file.startsWith(resolve(root) + sep) ||
        !type ||
        path.includes("\\")
      ) {
        res.writeHead(404).end();
        return;
      }
      const data = await readFile(file);
      res
        .writeHead(200, { "Content-Type": type, "Content-Length": data.length })
        .end(req.method === "HEAD" ? undefined : data);
    } catch {
      res.writeHead(404).end();
    }
  });
  attachRooms(server, rooms);
  return server;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const server = makeServer();
  server.listen(3456, "0.0.0.0", () =>
    console.log("Gravity Garage http://0.0.0.0:3456"),
  );
  for (const sig of ["SIGINT", "SIGTERM"])
    process.on(sig, () => {
      server.close();
      server.closeAllConnections();
      // Upgraded sockets are not counted as connections; give them a moment, then exit.
      setTimeout(() => process.exit(0), 500).unref();
    });
}
