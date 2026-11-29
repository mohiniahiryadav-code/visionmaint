import { getHudHub } from "@/lib/hud-hub";
import type { HudLiveState } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const hub = getHudHub();
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (state: HudLiveState) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(state)}\n\n`)
          );
        } catch {
          // stream closed
        }
      };

      send(hub.state);
      hub.sseListeners.add(send);

      const keepalive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          clearInterval(keepalive);
        }
      }, 15000);

      cleanup = () => {
        clearInterval(keepalive);
        hub.sseListeners.delete(send);
      };
    },
    cancel() {
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
