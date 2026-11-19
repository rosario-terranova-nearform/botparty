import { connection } from "next/server";
import { resolveApiKey } from "@/lib/ai/key";
import { jsonError, zodErrorMessage } from "@/lib/api";
import { findConversation, listMessages } from "@/lib/conversations/queries";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { enqueueUserMessage } from "@/lib/orchestrator/dispatcher";
import { mentionsUser } from "@/lib/orchestrator/mentions";
import { getSettings } from "@/lib/settings";
import { messageCreateSchema } from "@/lib/validation";

type RouteParams = { params: Promise<{ id: string }> };

// Ultimi 200 messaggi in ordine cronologico, con i dati dell'agente autore
// (nome, emoji, colore) join.
export async function GET(_request: Request, { params }: RouteParams) {
  await connection();
  const { id } = await params;

  if (!findConversation(id)) {
    return jsonError(404, "conversation_not_found", `No conversation with id "${id}".`);
  }

  return Response.json({ data: listMessages(id, 200) });
}

// Posta un messaggio utente: lo persiste, accoda il giro dell'orchestratore
// in background (single-flight per conversazione) e risponde subito 202.
// Gli eventi del giro arrivano su GET /api/conversations/[id]/events (SSE).
export async function POST(request: Request, { params }: RouteParams) {
  await connection();
  const { id } = await params;

  if (!findConversation(id)) {
    return jsonError(404, "conversation_not_found", `No conversation with id "${id}".`);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "validation_error", "Invalid JSON body.");
  }

  const parsed = messageCreateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "validation_error", zodErrorMessage(parsed.error));
  }

  const apiKey = resolveApiKey(request);
  if (!apiKey) {
    return jsonError(
      401,
      "missing_api_key",
      "No OpenRouter API key configured. Add it in the settings.",
    );
  }

  const { content, askEveryone } = parsed.data;
  const message = db
    .insert(messages)
    .values({
      conversationId: id,
      authorType: "user",
      content,
      mentionsUser: mentionsUser(content, getSettings().userHandle),
    })
    .returning()
    .get();

  enqueueUserMessage(id, { text: content, apiKey, askEveryone });

  return Response.json({ data: { messageId: message.id } }, { status: 202 });
}
