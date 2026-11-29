import http from "node:http";
import { parse } from "node:url";
import next from "next";
import { WebSocketServer } from "ws";
import { getDb } from "./src/lib/db";
import { broadcastHudState, getHudHub, updateHudDisplaySettings } from "./src/lib/hud-hub";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT || 3000);

const app = next({ dev, port });
const handle = app.getRequestHandler();

async function main() {
  // Initialize SQLite database & seed default data on startup
  getDb();
  await app.prepare();

  const server = http.createServer((req, res) => {
    const parsedUrl = parse(req.url || "/", true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });
  const hub = getHudHub();

  wss.on("connection", (ws) => {
    hub.wsClients.add(ws);
    broadcastHudState();

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "ESP32_TELEMETRY" && msg.telemetry) {
          updateHudDisplaySettings({
            telemetry: {
              ...msg.telemetry,
              connected: true,
            },
          });
        } else if (msg.type === "PING") {
          ws.send(JSON.stringify({ type: "PONG", timestamp: new Date().toISOString() }));
        }
      } catch {
        // ignore malformed client frame
      }
    });

    ws.on("close", () => {
      hub.wsClients.delete(ws);
      broadcastHudState();
    });
  });

  server.on("upgrade", (req, socket, head) => {
    const { pathname } = parse(req.url || "/", true);
    if (pathname === "/hud") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } else {
      // Let Next.js HMR or other upgrade handlers manage non-/hud upgrades
      if (pathname?.startsWith("/_next/")) {
        return;
      }
      socket.destroy();
    }
  });

  server.listen(port, () => {
    console.log(`> GlassOps AI ready on http://localhost:${port}`);
    console.log(`> Smart Glasses HUD WebSocket listening at ws://localhost:${port}/hud`);
  });
}

main().catch((err) => {
  console.error("Failed to start GlassOps AI server:", err);
  process.exit(1);
});
