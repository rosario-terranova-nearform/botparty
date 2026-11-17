import { connection } from "next/server";
import { jsonError } from "@/lib/api";
import { findConversation } from "@/lib/conversations/queries";
import { subscribeToConversation } from "@/lib/orchestrator/dispatcher";
import type { OrchestratorEvent } from "@/lib/orchestrator/events";

type RouteParams = { params: Promise<{ id: string }> };

const KEEPALIVE_INTERVAL_MS = 15_000;

// SSE: ritrasmette gli eventi dell'orchestratore per questa conversazione
// (typing, chunk, message, system, done). Ogni evento è un frame
// `data: <json>`; keep-alive con commenti ogni 15s; chiusura pulita quando
// il client si disconnette.
export async function GET(request: Request, { params }: RouteParams) {
  await connection();
  const { id } = await params;

  if (!findConversation(id)) {
    return jsonError(404, "conversation_not_found", `No conversation with id "${id}".`);
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      function close() {
        if (closed) return;
        closed = true;
        clearInterval(keepAlive);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream già chiuso.
        }
      }

      function send(payload: string) {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          close();
        }
      }

      const sendEvent = (event: OrchestratorEvent) =>
        send(`data: ${JSON.stringify(event)}\n\n`);

      const unsubscribe = subscribeToConversation(id, sendEvent);
      const keepAlive = setInterval(
        () => send(`: keep-alive\n\n`),
        KEEPALIVE_INTERVAL_MS,
      );
      request.signal.addEventListener("abort", close, { once: true });
      cleanup = close;

      // Commento iniziale: fa partire subito la risposta (header + flush).
      send(`: connected\n\n`);
    },
    cancel() {
      // Il client ha chiuso lo stream (es. EventSource.close()).
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
